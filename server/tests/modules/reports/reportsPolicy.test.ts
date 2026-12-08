import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_REPORT_DETAILS, MAX_SNAPSHOT_TEXT, buildMessageSnapshot, isActionAllowedFor, isClosed, parseReportInput, resolutionFor,
} from '../../../src/modules/reports/reportsPolicy.js';

describe('parseReportInput', () => {
  const ok = { targetType: 'user', targetId: 'abc', category: 'spam', details: '  lots of spam  ' };

  it('accepts a valid report and trims its details', () => {
    assert.deepEqual(parseReportInput(ok), { targetType: 'user', targetId: 'abc', category: 'spam', details: 'lots of spam' });
  });

  it('treats details as optional', () => {
    assert.equal(parseReportInput({ ...ok, details: undefined })?.details, '');
  });

  it('rejects an invalid type, category or target', () => {
    assert.equal(parseReportInput({ ...ok, targetType: 'group' }), null);
    assert.equal(parseReportInput({ ...ok, category: 'nope' }), null);
    assert.equal(parseReportInput({ ...ok, category: 123 }), null);
    assert.equal(parseReportInput({ ...ok, targetId: '' }), null);
    assert.equal(parseReportInput({ ...ok, targetId: 'x'.repeat(65) }), null);
  });

  it('rejects details over the limit', () => {
    assert.equal(parseReportInput({ ...ok, details: 'x'.repeat(MAX_REPORT_DETAILS + 1) }), null);
    assert.notEqual(parseReportInput({ ...ok, details: 'x'.repeat(MAX_REPORT_DETAILS) }), null);
  });
});

describe('buildMessageSnapshot', () => {
  const base = { authorId: 'u1', authorUsername: 'ana', conversationId: 'c1', conversationTitle: 'Group', createdAt: new Date('2026-01-01T00:00:00Z') };

  it('keeps only the fields it needs', () => {
    const snap = buildMessageSnapshot({ ...base, text: 'hi' });
    assert.deepEqual(Object.keys(snap).sort(), ['authorId', 'authorUsername', 'conversationId', 'conversationTitle', 'sentAt', 'text', 'truncated']);
    assert.equal(snap.truncated, false);
  });

  it('cuts the text at the limit and marks it as truncated', () => {
    const snap = buildMessageSnapshot({ ...base, text: 'x'.repeat(MAX_SNAPSHOT_TEXT + 50) });
    assert.equal((snap.text as string).length, MAX_SNAPSHOT_TEXT);
    assert.equal(snap.truncated, true);
  });
});

describe('report actions', () => {
  it('allows only the actions that fit each target type', () => {
    assert.equal(isActionAllowedFor('user', 'suspend_user'), true);
    assert.equal(isActionAllowedFor('user', 'delete_message'), false);
    assert.equal(isActionAllowedFor('server', 'suspend_server'), true);
    assert.equal(isActionAllowedFor('server', 'suspend_user'), false);
    assert.equal(isActionAllowedFor('message', 'delete_message'), true);
    assert.equal(isActionAllowedFor('message', 'suspend_user'), true);
    assert.equal(isActionAllowedFor('message', 'suspend_server'), false);
  });

  it('records the resolution that matches the action (no action = no_action)', () => {
    assert.equal(resolutionFor(null), 'no_action');
    assert.equal(resolutionFor('suspend_user'), 'user_suspended');
    assert.equal(resolutionFor('suspend_server'), 'server_suspended');
    assert.equal(resolutionFor('delete_message'), 'message_deleted');
  });

  it('treats resolved and dismissed as closed', () => {
    assert.equal(isClosed('resolved'), true);
    assert.equal(isClosed('dismissed'), true);
    assert.equal(isClosed('open'), false);
    assert.equal(isClosed('reviewing'), false);
  });
});
