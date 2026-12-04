import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { config } from '../../../src/config/env.js';
import { PUSH_PAYLOAD_BYTES, pushPayload, retryAfterDelayMs, validPushSubscription } from '../../../src/modules/notifications/webPush.js';
import { chatNoticeText, mentionNoticeText, type PushNotice } from '../../../src/modules/notifications/pushNotices.js';

const publicKey = Buffer.alloc(65, 1);
publicKey[0] = 4;
const keys = { p256dh: publicKey.toString('base64url'), auth: Buffer.alloc(16, 2).toString('base64url') };

describe('Web Push subscription validation', () => {
  it('accepts browser push service endpoints', () => {
    for (const endpoint of [
      'https://fcm.googleapis.com/fcm/send/token',
      'https://web.push.apple.com/Q123',
      'https://updates.push.services.mozilla.com/wpush/v2/token',
    ]) assert.equal(validPushSubscription({ endpoint, keys }), true);
  });

  it('rejects private or attacker-selected destinations', () => {
    for (const endpoint of [
      'http://fcm.googleapis.com/fcm/send/token',
      'https://127.0.0.1/push',
      'https://fcm.googleapis.com.evil.example/push',
      'https://user:pass@fcm.googleapis.com/push',
      'https://fcm.googleapis.com:444/push',
    ]) assert.equal(validPushSubscription({ endpoint, keys }), false);
  });

  it('rejects missing and malformed encryption keys', () => {
    assert.equal(validPushSubscription({ endpoint: 'https://fcm.googleapis.com/send', keys: { p256dh: 'short', auth: keys.auth } }), false);
    assert.equal(validPushSubscription({ endpoint: 'https://fcm.googleapis.com/send' }), false);
  });
});

describe('push service retry timing', () => {
  it('reads Retry-After seconds and HTTP dates', () => {
    const now = Date.parse('2026-10-29T12:00:00Z');
    assert.equal(retryAfterDelayMs({ 'retry-after': '90' }, now), 90_000);
    assert.equal(retryAfterDelayMs({ 'Retry-After': 'Thu, 29 Oct 2026 12:02:00 GMT' }, now), 120_000);
  });

  it('ignores missing or invalid headers', () => {
    assert.equal(retryAfterDelayMs(undefined), 0);
    assert.equal(retryAfterDelayMs({ 'retry-after': 'invalid' }), 0);
  });
});

describe('push payload size', () => {
  const savedAppUrl = config.APP_URL;
  before(() => { config.APP_URL = 'https://chat.example.com'; });
  after(() => { config.APP_URL = savedAppUrl; });
  const id = '0123456789abcdef0123456789abcdef';
  const uuid = '01234567-89ab-cdef-0123-456789abcdef';
  const extras = { path: `/channels/${uuid}/${uuid}`, tag: `chat-${uuid}`, avatar: `/uploads/${id}`, renotify: true };
  // a control character is the costliest thing a name or text can hold: JSON writes it as six bytes
  const worst = (length: number) => '\u0001'.repeat(length);

  it('pads every payload to the same size, which JSON still reads', () => {
    const short: PushNotice = { title: 'Ana', body: 'oi', path: '/friends', tag: 'social-1' };
    const long: PushNotice = { title: 'Ana', body: 'x'.repeat(120), ...extras };
    for (const notice of [short, long]) {
      const payload = pushPayload(notice);
      assert.equal(Buffer.byteLength(payload), PUSH_PAYLOAD_BYTES);
      assert.equal(JSON.parse(payload).notification.body, notice.body);
    }
  });

  it('fits the longest notice the text limits allow', () => {
    const name = worst(32);
    const channelTitle = worst(80);
    const serverName = worst(100);
    const text = worst(120);
    const notices: PushNotice[] = [
      { ...chatNoticeText({ direct: false, name, text, channelTitle, serverName, kind: 'text', callDurationSeconds: null, invitedChannel: null }), ...extras },
      { ...chatNoticeText({ direct: false, name, text: '', channelTitle, serverName, kind: 'call_invite', callDurationSeconds: null, invitedChannel: { name: channelTitle, serverName } }), ...extras },
      { ...mentionNoticeText({ direct: false, name, text, channelTitle, serverName }), ...extras },
    ];
    for (const notice of notices) assert.equal(Buffer.byteLength(pushPayload(notice)), PUSH_PAYLOAD_BYTES);
  });
});
