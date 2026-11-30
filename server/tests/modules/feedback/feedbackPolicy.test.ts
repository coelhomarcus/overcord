import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_FEEDBACK_BODY, MAX_FEEDBACK_RESPONSE, MAX_FEEDBACK_TITLE, hasUnseenUpdate, parseFeedbackInput, parseFeedbackReview,
} from '../../../src/modules/feedback/feedbackPolicy.js';

describe('parseFeedbackInput', () => {
  const ok = { category: 'idea', title: '  Fixar   conversas ', body: '  Queria poder fixar\r\nconversas no topo.  ' };

  it('accepts a valid feedback, folding the title to one line and trimming the body', () => {
    assert.deepEqual(parseFeedbackInput(ok), { category: 'idea', title: 'Fixar conversas', body: 'Queria poder fixar\nconversas no topo.' });
  });

  it('refuses an unknown category', () => {
    assert.equal(parseFeedbackInput({ ...ok, category: 'spam' }), null);
    assert.equal(parseFeedbackInput({ ...ok, category: 1 }), null);
  });

  it('refuses a title or body too short or too long', () => {
    assert.equal(parseFeedbackInput({ ...ok, title: 'ab' }), null);
    assert.equal(parseFeedbackInput({ ...ok, title: 'x'.repeat(MAX_FEEDBACK_TITLE + 1) }), null);
    assert.equal(parseFeedbackInput({ ...ok, body: 'curto' }), null);
    assert.equal(parseFeedbackInput({ ...ok, body: 'x'.repeat(MAX_FEEDBACK_BODY + 1) }), null);
    assert.notEqual(parseFeedbackInput({ ...ok, body: 'x'.repeat(MAX_FEEDBACK_BODY) }), null);
  });
});

describe('parseFeedbackReview', () => {
  it('takes a known status and an optional answer', () => {
    assert.deepEqual(parseFeedbackReview({ status: 'approved', response: ' Valeu! ' }), { status: 'approved', response: 'Valeu!' });
    assert.deepEqual(parseFeedbackReview({ status: 'reviewing' }), { status: 'reviewing', response: '' });
  });

  it('refuses an unknown status or an answer past the limit', () => {
    assert.equal(parseFeedbackReview({ status: 'closed' }), null);
    assert.equal(parseFeedbackReview({ status: 'declined', response: 'x'.repeat(MAX_FEEDBACK_RESPONSE + 1) }), null);
  });
});

describe('hasUnseenUpdate', () => {
  const at = (s: number) => new Date(s * 1000);

  it('is news only when the team changed it after the author last looked', () => {
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: null, seenAt: null }), false);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: null }), true);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: at(5) }), true);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: at(10) }), false);
    assert.equal(hasUnseenUpdate({ teamUpdatedAt: at(10), seenAt: at(20) }), false);
  });
});
