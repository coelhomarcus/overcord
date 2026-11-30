import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { addOwnMessage, createTicket, getOwnTicket, listOwnTickets, markOwnTicketSeen } from '../../src/modules/support/supportRepository.js';
import { getAdminSupportTicket, listAdminSupport, replyToTicket, setTicketStatus } from '../../src/modules/admin/adminSupport.js';
import { makeUser, pool } from './helpers.js';

after(() => pool.end());

const ticket = { category: 'account' as const, subject: 'Não consigo entrar', body: 'O código de duas etapas não chega.' };

describe('support tickets (real Postgres)', () => {
  it('a conversation between the author and the team moves the status and the news', async () => {
    const author = await makeUser('supauthor');
    const admin = await makeUser('supadmin', 'admin');
    const ctx = { actor: { id: admin.id, username: admin.username }, requestId: 'req' };

    const opened = await createTicket(author.id, ticket);
    assert.equal(opened.status, 'open');
    assert.equal(opened.unseen, false);

    const queue = await listAdminSupport({ status: 'open' });
    assert.ok(typeof queue === 'object');
    const row = queue.items.find((item) => item.id === opened.id);
    assert.ok(row, 'the new ticket waits in the open queue');
    assert.equal(row.author, author.username);
    assert.equal(row.messageCount, 1);
    assert.equal(row.lastFromTeam, false);

    assert.deepEqual(await replyToTicket(ctx, opened.id, { body: 'Confira a caixa de spam.', status: 'waiting_user' }), { code: 'ok' });
    const answered = await getOwnTicket(author.id, opened.id);
    assert.ok(answered);
    assert.equal(answered.ticket.status, 'waiting_user');
    assert.equal(answered.ticket.unseen, true);
    assert.deepEqual(answered.messages.map((m) => [m.fromTeam, m.body]), [[false, ticket.body], [true, 'Confira a caixa de spam.']]);
    // the author never learns which admin answered
    assert.ok(!('author' in answered.messages[1]!));

    assert.equal(await markOwnTicketSeen(author.id, opened.id), true);
    assert.equal(await markOwnTicketSeen(author.id, opened.id), false);
    assert.equal((await listOwnTickets(author.id)).find((t) => t.id === opened.id)?.unseen, false);

    assert.deepEqual(await setTicketStatus(ctx, opened.id, 'resolved'), { code: 'ok' });
    // writing again reopens a resolved ticket for the team
    assert.ok(await addOwnMessage(author.id, opened.id, 'Ainda não chegou.'));
    const detail = await getAdminSupportTicket(opened.id);
    assert.ok(detail);
    assert.equal(detail.ticket.status, 'open');
    assert.equal(detail.ticket.messageCount, 3);
    assert.equal(detail.messages[1]!.author, admin.username);
    assert.deepEqual(detail.history.map((h) => h.action).sort(), ['support.reply', 'support.status']);
  });

  it('another account can neither read nor write to a ticket', async () => {
    const author = await makeUser('supowner');
    const stranger = await makeUser('supstranger');
    const opened = await createTicket(author.id, ticket);
    assert.equal(await getOwnTicket(stranger.id, opened.id), null);
    assert.equal(await addOwnMessage(stranger.id, opened.id, 'oi'), null);
    assert.equal(await markOwnTicketSeen(stranger.id, opened.id), false);
    assert.equal(await getOwnTicket(author.id, 'not-a-uuid'), null);
  });

  it('an account that is no longer an admin cannot answer', async () => {
    const author = await makeUser('supauthor2');
    const plain = await makeUser('supplain');
    const opened = await createTicket(author.id, ticket);
    assert.deepEqual(await replyToTicket({ actor: { id: plain.id, username: plain.username }, requestId: 'req' }, opened.id, { body: 'oi', status: 'resolved' }), { code: 'forbidden' });
  });
});
