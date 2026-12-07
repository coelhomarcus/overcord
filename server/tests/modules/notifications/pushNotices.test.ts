import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  chatNoticeText, friendAcceptedNoticeText, friendRequestNoticeText, handleLine, mentionNoticeText, noticePerson, previewText, pushAvatarPath,
  serverIconPath, serverInvitationNoticeText, type ChatNoticeInput,
} from '../../../src/modules/notifications/pushNotices.js';

const chatNoticeTextPt = (input: ChatNoticeInput) => chatNoticeText(input, 'pt-BR');
const mentionNoticeTextPt = (input: Parameters<typeof mentionNoticeText>[0]) => mentionNoticeText(input, 'pt-BR');
const friendRequestNoticeTextPt = (input: Parameters<typeof friendRequestNoticeText>[0]) => friendRequestNoticeText(input, 'pt-BR');
const friendAcceptedNoticeTextPt = (input: Parameters<typeof friendAcceptedNoticeText>[0]) => friendAcceptedNoticeText(input, 'pt-BR');
const serverInvitationNoticeTextPt = (input: Parameters<typeof serverInvitationNoticeText>[0]) => serverInvitationNoticeText(input, 'pt-BR');

const chat: ChatNoticeInput = {
  direct: false, name: 'Ana', text: 'oi', channelTitle: 'geral', serverName: 'Equipe', kind: 'text', callDurationSeconds: null, invitedChannel: null,
};

describe('chat push text', () => {
  it('names the sender once in a DM, in the title', () => {
    assert.deepEqual(chatNoticeTextPt({ ...chat, direct: true, text: 'oi, tudo bem?' }), { title: 'Ana', body: 'oi, tudo bem?' });
    assert.deepEqual(chatNoticeTextPt({ ...chat, direct: true, text: '' }), { title: 'Ana', body: 'Enviou uma mensagem' });
  });

  it('keeps the author in the body of a channel message, where several people write', () => {
    assert.deepEqual(chatNoticeTextPt(chat), { title: '#geral · Equipe', body: 'Ana: oi' });
    assert.equal(chatNoticeTextPt({ ...chat, text: '' }).body, 'Ana enviou uma mensagem');
  });

  it('says a sticker was sent instead of an empty message', () => {
    assert.equal(chatNoticeTextPt({ ...chat, text: '', sticker: true }).body, 'Ana enviou uma figurinha');
    assert.deepEqual(chatNoticeTextPt({ ...chat, direct: true, text: '', sticker: true }), { title: 'Ana', body: 'Enviou uma figurinha' });
  });

  it('defaults to English for the call and its duration', () => {
    const call = { ...chat, direct: true, kind: 'dm_call', callDurationSeconds: 720 };
    assert.deepEqual(chatNoticeText(call), { title: 'Ana', body: 'Started a call · 12 minutes' });
  });

  it('describes DM calls without repeating the name', () => {
    const call = { ...chat, direct: true, kind: 'dm_call' };
    assert.deepEqual(chatNoticeTextPt(call), { title: 'Ana', body: 'Iniciou uma chamada' });
    assert.equal(chatNoticeTextPt({ ...call, callDurationSeconds: 720 }).body, 'Iniciou uma chamada · 12 minutos');
    assert.equal(chatNoticeTextPt({ ...call, callDurationSeconds: 90 }).body, 'Iniciou uma chamada · 1 minuto');
  });

  it('describes a voice channel invitation', () => {
    const invite = { ...chat, kind: 'call_invite', invitedChannel: { name: 'Sala', serverName: 'Equipe' } };
    assert.equal(chatNoticeTextPt({ ...invite, direct: true }).body, 'Chamou você para o canal de voz Sala em Equipe');
    assert.equal(chatNoticeTextPt(invite).body, 'Ana chamou você para o canal de voz Sala em Equipe');
  });
});

describe('mention push text', () => {
  it('says who, where and what', () => {
    assert.deepEqual(mentionNoticeTextPt({ direct: false, name: 'Ana', text: 'oi @você', channelTitle: 'geral', serverName: 'Equipe' }),
      { title: 'Ana em #geral · Equipe', body: 'oi @você' });
    assert.deepEqual(mentionNoticeTextPt({ direct: true, name: 'Ana', text: 'oi @você', channelTitle: '', serverName: '' }),
      { title: 'Ana mencionou você', body: 'oi @você' });
  });
});

describe('social push text', () => {
  it('names the person on friend requests and acceptances', () => {
    assert.deepEqual(friendRequestNoticeTextPt({ username: 'ana', displayName: 'Ana Maria' }),
      { title: 'Ana Maria enviou um pedido de amizade', body: '@ana' });
    assert.deepEqual(friendAcceptedNoticeTextPt({ username: 'ana', displayName: '' }),
      { title: 'ana aceitou seu pedido de amizade', body: '' });
  });

  it('names the server and the inviter on a server invitation', () => {
    assert.deepEqual(serverInvitationNoticeTextPt({ inviterName: 'Ana', serverName: 'Equipe do projeto' }),
      { title: 'Convite para Equipe do projeto', body: 'Ana convidou você' });
  });

  it('skips the handle when it would repeat the name', () => {
    assert.equal(handleLine({ username: 'ana', displayName: 'ana' }), '');
    assert.equal(handleLine({ username: 'ana', displayName: '' }), '');
  });
});

describe('push helpers', () => {
  it('collapses whitespace and caps the preview', () => {
    assert.equal(previewText('  a\n\n b  '), 'a b');
    assert.equal(previewText('x'.repeat(300)).length, 120);
  });

  it('shows a role mention by the role name, and a deleted role as such', () => {
    const role = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';
    const gone = '00000000-0000-4000-8000-000000000000';
    const names = (id: string) => (id === role ? 'Moderação' : undefined);
    assert.equal(previewText(`<@&${role}> e <@&${gone}>`, names, 'pt-BR'), '@Moderação e @cargo-excluído');
  });

  it('uses only our own uploaded avatars, preferring the still frame', () => {
    const id = 'a'.repeat(32);
    assert.equal(pushAvatarPath({ avatar: `/uploads/${id}`, avatarPoster: '' }), `/uploads/${id}`);
    assert.equal(pushAvatarPath({ avatar: `/uploads/${id}`, avatarPoster: `/uploads/${'b'.repeat(32)}` }), `/uploads/${'b'.repeat(32)}`);
    assert.equal(pushAvatarPath({ avatar: 'https://example.com/a.png', avatarPoster: '' }), undefined);
    assert.equal(pushAvatarPath(null), undefined);
  });

  it('names a person by display name, with their avatar only when it is our own upload', () => {
    const user = { id: 'u1', username: 'ana', displayName: '', avatar: 'https://example.com/a.png', avatarPoster: '', avatarColor: 'teal' };
    assert.deepEqual(noticePerson(user), { id: 'u1', name: 'ana', avatarColor: 'teal' });
    const avatar = `/uploads/${'c'.repeat(32)}`;
    assert.deepEqual(noticePerson({ ...user, displayName: 'Ana', avatar }), { id: 'u1', name: 'Ana', avatarColor: 'teal', avatar });
  });

  it('uses a server icon only when it is our own upload', () => {
    assert.equal(serverIconPath(`/uploads/${'d'.repeat(32)}`), `/uploads/${'d'.repeat(32)}`);
    assert.equal(serverIconPath(''), undefined);
    assert.equal(serverIconPath('https://example.com/icon.png'), undefined);
  });
});
