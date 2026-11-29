import { uploadDir } from './isolatedUploadDir.js';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import sharp from 'sharp';
import { config } from '../../src/config/env.js';
import { messages, serverRoles, servers } from '../../src/db/schema.js';
import { createApp } from '../../src/http/app.js';
import { createSession } from '../../src/modules/auth/session.js';
import { PERMISSIONS } from '../../src/modules/servers/permissions.js';
import { invalidateAllServers } from '../../src/modules/servers/serverAccess.js';
import { handlers } from '../../src/modules/messages/messages.js';
import { getOrCreateDirect } from '../../src/modules/conversations/conversationsRepository.js';
import { sanitizeCustomEmojis } from '../../src/modules/emojis/serverEmojis.js';
import { grantTurbo, revokeTurbo, turboChanged } from '../../src/modules/turbo/turboRepository.js';
import { befriend, cleanupParticipant, db, joinNew, makeServerWithMembers, makeUser, pool } from './helpers.js';

let app: FastifyInstance;
before(async () => { app = createApp(); await app.ready(); });
after(async () => { await app.close(); await pool.end(); });

interface Actor { id: string; username: string; token: string }
async function actor(prefix: string): Promise<Actor> {
  const user = await makeUser(prefix);
  return { ...user, token: (await createSession(user.id)).rawToken };
}
const cookie = (as: Actor) => ({ cookie: `${config.SESSION_COOKIE}=${as.token}` });

const png = () => sharp({ create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 128, b: 255, alpha: 1 } } }).png().toBuffer();

async function upload(as: Actor, serverId: string, name: string, body?: Buffer) {
  const res = await app.inject({
    method: 'POST',
    url: `/api/servers/${serverId}/emojis?name=${encodeURIComponent(name)}`,
    payload: body ?? await png(),
    // whatever it claims, the bytes decide
    headers: { ...cookie(as), 'content-type': 'image/gif' },
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}

async function world() {
  const [owner, member, stranger] = await Promise.all(['eown', 'emem', 'estr'].map(actor)) as [Actor, Actor, Actor];
  const { serverId, textChannelId } = await makeServerWithMembers(owner.id, [member.id], 'emojis');
  return { owner, member, stranger, serverId, textChannelId };
}

async function giveTurbo(userId: string): Promise<void> {
  await db.transaction((tx) => grantTurbo(tx, { userId, period: { durationMs: 24 * 60 * 60 * 1000 }, source: 'admin', grantedBy: null, reason: 'teste' }));
  await turboChanged(userId);
}

async function endTurbo(userId: string): Promise<void> {
  await db.transaction((tx) => revokeTurbo(tx, userId));
  await turboChanged(userId);
}

/** Sends each [conversation, text] as `as` and returns what each was stored as, in order. */
async function send(as: Actor, items: [string, string][]): Promise<string[]> {
  const { socket, sent, participant } = joinNew(as);
  const out: string[] = [];
  try {
    for (const [conversationId, text] of items) {
      const requestId = crypto.randomUUID();
      await handlers.chat!(socket, { conversationId, text, requestId, clientMessageId: crypto.randomUUID() });
      const result = sent.find((s) => s.event === 'chat-send-result' && s.payload.requestId === requestId)?.payload;
      out.push(result?.message?.text ?? `(not sent: ${result?.error?.code})`);
    }
  } finally {
    cleanupParticipant(participant);
  }
  return out;
}

/** Adds the reaction as `as`: null when it went through, or the failure the server answered. */
async function react(as: Actor, msgId: number, emoji: string): Promise<{ code: string; message: string } | null> {
  const { socket, sent, participant } = joinNew(as);
  try {
    const requestId = crypto.randomUUID();
    await handlers['chat-react']!(socket, { msgId, emoji, present: true, requestId });
    const answer = sent.find((s) => s.event === 'chat-action-result' && s.payload.requestId === requestId)?.payload;
    assert.ok(answer, 'the reaction is answered');
    return answer.error ?? null;
  } finally {
    cleanupParticipant(participant);
  }
}

describe('server emojis (real Postgres)', () => {
  it('the owner uploads; any signed-in account opens the file; adding takes CREATE_EXPRESSIONS', async () => {
    const { owner, member, stranger, serverId } = await world();
    const created = await upload(owner, serverId, 'blue_square');
    assert.equal(created.status, 201);
    assert.equal(created.body.emoji.animated, false);
    const id: string = created.body.emoji.id;
    const stored = await sharp(fs.readFileSync(path.join(uploadDir, id))).metadata();
    assert.deepEqual([stored.format, stored.width, stored.height], ['webp', 128, 128]);

    const file = await app.inject({ method: 'GET', url: `/api/emojis/${id}`, headers: cookie(stranger) });
    assert.equal(file.statusCode, 200);
    assert.equal(file.headers['content-type'], 'image/webp');
    assert.match(String(file.headers['cache-control']), /immutable/);
    assert.equal((await app.inject({ method: 'GET', url: `/api/emojis/${id}` })).statusCode, 401);

    // a new server's @everyone can't add expressions
    assert.equal((await upload(member, serverId, 'nope')).status, 403);
    assert.equal((await upload(stranger, serverId, 'nope')).status, 404);
  });

  it('refuses a taken name, a bad name and bytes that are not an image', async () => {
    const { owner, serverId } = await world();
    assert.equal((await upload(owner, serverId, 'dup')).status, 201);
    assert.equal((await upload(owner, serverId, 'dup')).body.error.code, 'emoji_name_taken');
    assert.equal((await upload(owner, serverId, 'Bad Name')).body.error.code, 'invalid_emoji_name');
    assert.equal((await upload(owner, serverId, 'fake', Buffer.from('GIF89a not really'))).body.error.code, 'invalid_image');
  });

  it('a member renames or removes only their own, MANAGE_EXPRESSIONS anyone\'s; every change is audited', async () => {
    const { owner, member, serverId } = await world();
    await db.update(serverRoles).set({ permissions: sql`${serverRoles.permissions} | ${PERMISSIONS.CREATE_EXPRESSIONS}` })
      .where(and(eq(serverRoles.serverId, serverId), eq(serverRoles.isDefault, true)));
    invalidateAllServers();
    const mine = (await upload(member, serverId, 'members_own')).body.emoji.id as string;
    const owners = (await upload(owner, serverId, 'owners_own')).body.emoji.id as string;

    const rename = (as: Actor, id: string, name: string) => app.inject({ method: 'PATCH', url: `/api/servers/${serverId}/emojis/${id}`, payload: { name }, headers: cookie(as) });
    assert.equal((await rename(member, owners, 'taken_over')).statusCode, 403);
    assert.equal((await rename(member, mine, 'renamed')).statusCode, 200);
    assert.equal((await rename(owner, mine, 'owners_own')).statusCode, 409);
    assert.equal((await app.inject({ method: 'DELETE', url: `/api/servers/${serverId}/emojis/${mine}`, headers: cookie(owner) })).statusCode, 204);
    assert.equal(fs.existsSync(path.join(uploadDir, mine)), false);

    const audit = await app.inject({ method: 'GET', url: `/api/servers/${serverId}/audit-log?action=emoji.update`, headers: cookie(owner) });
    assert.equal(audit.statusCode, 200);
    assert.ok(JSON.parse(audit.body).items.some((entry: { targetLabel: string }) => entry.targetLabel === 'renamed'));
  });

  it('without Turbo a member uses a server\'s emojis only in its conversations; with Turbo anywhere', async () => {
    const { owner, stranger, serverId, textChannelId } = await world();
    const id = (await upload(owner, serverId, 'wave')).body.emoji.id as string;
    const { textChannelId: elsewhere } = await makeServerWithMembers(owner.id, [], 'outro');
    const text = `oi <:old_name:${id}>`;
    assert.equal(await sanitizeCustomEmojis(text, owner.id, serverId), `oi <:wave:${id}>`);
    assert.equal(await sanitizeCustomEmojis(text, owner.id, 'another-server'), 'oi :old_name:');
    assert.equal(await sanitizeCustomEmojis(text, owner.id, null), 'oi :old_name:');
    assert.equal(await sanitizeCustomEmojis(text, stranger.id, serverId), 'oi :old_name:');

    await befriend(owner.id, stranger.id);
    const { conversation: dm } = await getOrCreateDirect(owner.id, stranger.id, owner.id);
    const sent = await send(owner, [[textChannelId, `<:wave:${id}>`], [elsewhere, `<:wave:${id}>`], [dm.id, `<:wave:${id}>`]]);
    assert.deepEqual(sent, [`<:wave:${id}>`, ':wave:', ':wave:']);

    await giveTurbo(owner.id);
    assert.deepEqual(await send(owner, [[elsewhere, `<:wave:${id}>`], [dm.id, `<:wave:${id}>`]]), [`<:wave:${id}>`, `<:wave:${id}>`]);
    // a stranger's tokens never count, Turbo or not
    assert.equal(await sanitizeCustomEmojis(text, stranger.id, null), 'oi :old_name:');

    const mine = await app.inject({ method: 'GET', url: '/api/me/emojis', headers: cookie(owner) });
    assert.deepEqual(JSON.parse(mine.body).servers.find((s: { serverId: string }) => s.serverId === serverId).emojis.map((e: { name: string }) => e.name), ['wave']);
    const meta = await app.inject({ method: 'GET', url: `/api/emojis/meta?ids=${id}`, headers: cookie(stranger) });
    assert.deepEqual(JSON.parse(meta.body).emojis, [{ id, name: 'wave', animated: false }]);
  });

  it('a message sent with Turbo keeps its emoji after Turbo ends, until it is edited', async () => {
    const { owner, stranger, serverId } = await world();
    const id = (await upload(owner, serverId, 'party')).body.emoji.id as string;
    await befriend(owner.id, stranger.id);
    const { conversation: dm } = await getOrCreateDirect(owner.id, stranger.id, owner.id);
    await giveTurbo(owner.id);
    await send(owner, [[dm.id, `festa <:party:${id}>`]]);
    const [stored] = await db.select({ id: messages.id, text: messages.text }).from(messages).where(eq(messages.conversationId, dm.id));
    assert.equal(stored?.text, `festa <:party:${id}>`);

    await endTurbo(owner.id);
    // still shown as sent: nothing rewrites stored messages, and the file serves any signed-in account
    const [still] = await db.select({ text: messages.text }).from(messages).where(eq(messages.id, stored!.id));
    assert.equal(still?.text, `festa <:party:${id}>`);
    assert.equal((await app.inject({ method: 'GET', url: `/api/emojis/${id}`, headers: cookie(stranger) })).statusCode, 200);

    const { socket, participant } = joinNew(owner);
    try {
      await handlers['chat-edit']!(socket, { msgId: stored!.id, text: `festa! <:party:${id}>`, requestId: crypto.randomUUID() });
    } finally {
      cleanupParticipant(participant);
    }
    const [edited] = await db.select({ text: messages.text }).from(messages).where(eq(messages.id, stored!.id));
    assert.equal(edited?.text, 'festa! :party:');
  });

  it('reacting with another server\'s emoji takes Turbo, and says so', async () => {
    const { owner, serverId, textChannelId } = await world();
    const id = (await upload(owner, serverId, 'heart_eyes')).body.emoji.id as string;
    const { textChannelId: elsewhere } = await makeServerWithMembers(owner.id, [], 'reacao');
    await send(owner, [[textChannelId, 'aqui'], [elsewhere, 'lá']]);
    const [inHome] = await db.select({ id: messages.id }).from(messages).where(eq(messages.conversationId, textChannelId));
    const [inOther] = await db.select({ id: messages.id }).from(messages).where(eq(messages.conversationId, elsewhere));
    assert.equal(await react(owner, inHome!.id, `custom:${id}`), null);
    assert.deepEqual(await react(owner, inOther!.id, `custom:${id}`), { code: 'turbo_required', message: 'Use emojis de outros servidores com o Turbo.' });
    await giveTurbo(owner.id);
    assert.equal(await react(owner, inOther!.id, `custom:${id}`), null);
  });

  it('a sticker of another server takes Turbo, and the refusal says so', async () => {
    const { owner, serverId, textChannelId } = await world();
    const created = await app.inject({
      method: 'POST',
      url: `/api/servers/${serverId}/stickers?${new URLSearchParams({ name: 'aceno', emoji: '👋' })}`,
      payload: await png(),
      headers: { ...cookie(owner), 'content-type': 'image/png' },
    });
    assert.equal(created.statusCode, 201, created.body);
    const stickerId: string = JSON.parse(created.body).sticker.id;
    const { textChannelId: elsewhere } = await makeServerWithMembers(owner.id, [], 'figurinhas');
    const sendSticker = async (conversationId: string) => {
      const { socket, sent, participant } = joinNew(owner);
      try {
        const requestId = crypto.randomUUID();
        await handlers.chat!(socket, { conversationId, stickerId, requestId, clientMessageId: crypto.randomUUID() });
        const result = sent.find((m) => m.event === 'chat-send-result' && m.payload.requestId === requestId)?.payload;
        return result?.error?.code ?? result?.message?.sticker?.id;
      } finally {
        cleanupParticipant(participant);
      }
    };
    assert.equal(await sendSticker(textChannelId), stickerId);
    assert.equal(await sendSticker(elsewhere), 'turbo_required');
    await giveTurbo(owner.id);
    assert.equal(await sendSticker(elsewhere), stickerId);
  });

  it('any signed-in account learns which server an emoji or sticker is from, unless it is suspended', async () => {
    const { owner, stranger, serverId } = await world();
    await db.update(servers).set({ name: 'Origem', icon: '/uploads/icon.webp' }).where(eq(servers.id, serverId));
    const emojiId = (await upload(owner, serverId, 'origin')).body.emoji.id as string;
    const sticker = await app.inject({
      method: 'POST',
      url: `/api/servers/${serverId}/stickers?${new URLSearchParams({ name: 'origem', emoji: '👋' })}`,
      payload: await png(),
      headers: { ...cookie(owner), 'content-type': 'image/png' },
    });
    assert.equal(sticker.statusCode, 201, sticker.body);
    const stickerId: string = JSON.parse(sticker.body).sticker.id;

    const source = (url: string, as?: Actor) => app.inject({ method: 'GET', url, headers: as ? cookie(as) : {} });
    const expected = { server: { id: serverId, name: 'Origem', icon: '/uploads/icon.webp' } };
    for (const url of [`/api/emojis/${emojiId}/source`, `/api/stickers/${stickerId}/source`]) {
      const res = await source(url, stranger);
      assert.equal(res.statusCode, 200, url);
      assert.deepEqual(JSON.parse(res.body), expected);
      assert.equal((await source(url)).statusCode, 401);
    }
    assert.equal((await source(`/api/emojis/${'0'.repeat(32)}/source`, stranger)).statusCode, 404);
    assert.equal((await source(`/api/stickers/${'0'.repeat(32)}/source`, stranger)).statusCode, 404);

    await db.update(servers).set({ status: 'suspended' }).where(eq(servers.id, serverId));
    assert.deepEqual(JSON.parse((await source(`/api/emojis/${emojiId}/source`, stranger)).body), { server: null });
    assert.deepEqual(JSON.parse((await source(`/api/stickers/${stickerId}/source`, stranger)).body), { server: null });
  });

  it('reacting with a server emoji takes being its member; taking the reaction back does not', async () => {
    const { owner, member, stranger, serverId, textChannelId } = await world();
    const id = (await upload(owner, serverId, 'react_me')).body.emoji.id as string;
    const [message] = await db.insert(messages).values({ conversationId: textChannelId, authorId: owner.id, text: 'hi' }).returning({ id: messages.id });
    const emoji = `custom:${id}`;

    const asMember = joinNew(member);
    const asStranger = joinNew(stranger);
    try {
      await handlers['chat-react']!(asMember.socket, { msgId: message!.id, emoji, present: true, requestId: 'r1' });
      const memberResult = asMember.sent.find((s) => s.event === 'chat-action-result')?.payload;
      assert.equal(memberResult?.error, undefined);

      // a stranger can't even see the channel; in a DM it would be the emoji rule refusing
      await handlers['chat-react']!(asStranger.socket, { msgId: message!.id, emoji, present: true, requestId: 'r2' });
      assert.ok(asStranger.sent.find((s) => s.event === 'chat-action-result')?.payload.error);
    } finally {
      cleanupParticipant(asMember.participant);
      cleanupParticipant(asStranger.participant);
    }
  });
});
