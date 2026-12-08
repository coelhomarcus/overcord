import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  friendAcceptedNoticeText, friendRequestNoticeText, handleLine, noticePerson, serverIconPath, serverInvitationNoticeText, uploadedAvatarPath,
} from '../../../src/modules/notifications/noticeText.js';

const friendRequestNoticeTextPt = (input: Parameters<typeof friendRequestNoticeText>[0]) => friendRequestNoticeText(input, 'pt-BR');
const friendAcceptedNoticeTextPt = (input: Parameters<typeof friendAcceptedNoticeText>[0]) => friendAcceptedNoticeText(input, 'pt-BR');
const serverInvitationNoticeTextPt = (input: Parameters<typeof serverInvitationNoticeText>[0]) => serverInvitationNoticeText(input, 'pt-BR');

describe('social notice text', () => {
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

describe('notice pictures', () => {
  it('uses only our own uploaded avatars, preferring the still frame', () => {
    const id = 'a'.repeat(32);
    assert.equal(uploadedAvatarPath({ avatar: `/uploads/${id}`, avatarPoster: '' }), `/uploads/${id}`);
    assert.equal(uploadedAvatarPath({ avatar: `/uploads/${id}`, avatarPoster: `/uploads/${'b'.repeat(32)}` }), `/uploads/${'b'.repeat(32)}`);
    assert.equal(uploadedAvatarPath({ avatar: 'https://example.com/a.png', avatarPoster: '' }), undefined);
    assert.equal(uploadedAvatarPath(null), undefined);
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
