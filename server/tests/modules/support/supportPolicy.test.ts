import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_SUPPORT_MESSAGE, MAX_SUPPORT_SUBJECT, hasUnseenUpdate, parseSupportMessage, parseSupportReply, parseSupportTicketInput,
} from '../../../src/modules/support/supportPolicy.js';

describe('parseSupportTicketInput', () => {
  const ok = { category: 'account', subject: '  Não   consigo entrar ', body: '  O código de duas etapas\r\nnão chega.  ' };

  it('accepts a valid ticket, folding the subject to one line and trimming the message', () => {
    assert.deepEqual(parseSupportTicketInput(ok), { category: 'account', subject: 'Não consigo entrar', body: 'O código de duas etapas\nnão chega.' });
  });

  it('refuses an unknown category', () => {
    assert.equal(parseSupportTicketInput({ ...ok, category: 'spam' }), null);
    assert.equal(parseSupportTicketInput({ ...ok, category: undefined }), null);
  });

  it('refuses a subject or first message too short or too long', () => {
    assert.equal(parseSupportTicketInput({ ...ok, subject: 'ab' }), null);
    assert.equal(parseSupportTicketInput({ ...ok, subject: 'x'.repeat(MAX_SUPPORT_SUBJECT + 1) }), null);
    assert.equal(parseSupportTicketInput({ ...ok, body: 'socorro' }), null);
    assert.equal(parseSupportTicketInput({ ...ok, body: 'x'.repeat(MAX_SUPPORT_MESSAGE + 1) }), null);
    assert.notEqual(parseSupportTicketInput({ ...ok, body: 'x'.repeat(MAX_SUPPORT_MESSAGE) }), null);
  });
});

describe('parseSupportMessage', () => {
  it('takes any text that is not blank, up to the limit', () => {
    assert.equal(parseSupportMessage(' Valeu! '), 'Valeu!');
    assert.equal(parseSupportMessage('ok\n\n\n\nfuncionou'), 'ok\n\nfuncionou');
    assert.equal(parseSupportMessage('   \n '), null);
    assert.equal(parseSupportMessage(undefined), null);
    assert.equal(parseSupportMessage('x'.repeat(MAX_SUPPORT_MESSAGE + 1)), null);
  });
});

describe('parseSupportReply', () => {
  it('hands the ticket to its author unless the admin chooses another status', () => {
    assert.deepEqual(parseSupportReply({ body: 'Tente de novo agora.' }), { body: 'Tente de novo agora.', status: 'waiting_user' });
    assert.deepEqual(parseSupportReply({ body: 'Resolvido!', status: 'resolved' }), { body: 'Resolvido!', status: 'resolved' });
  });

  it('refuses an empty answer or an unknown status', () => {
    assert.equal(parseSupportReply({ body: ' ', status: 'resolved' }), null);
    assert.equal(parseSupportReply({ body: 'Oi', status: 'closed' }), null);
  });
});

describe('hasUnseenUpdate', () => {
  const at = (s: number) => new Date(s * 1000);

  it('is news only when the team changed it after the author last looked', () => {
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: null, seenAt: null }), false);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: null }), true);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: at(5) }), true);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: at(10) }), false);
  });
});
