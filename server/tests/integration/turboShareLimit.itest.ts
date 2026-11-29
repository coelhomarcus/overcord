import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { TrackSource } from 'livekit-server-sdk';
import { config } from '../../src/config/env.js';
import { roomNameFor } from '../../src/integrations/livekit/livekit.js';
import { resetCallRoomSync, sweepCallRooms } from '../../src/modules/calls/callRoomSync.js';
import { setCallConversationId } from '../../src/modules/presence/participants.js';
import { grantTurbo, turboChanged } from '../../src/modules/turbo/turboRepository.js';
import { cleanupParticipant, db, joinNew, makeUser, pool } from './helpers.js';

const original = { url: config.LIVEKIT_URL, key: config.LIVEKIT_API_KEY };
before(() => { config.LIVEKIT_URL = 'wss://sfu.test'; config.LIVEKIT_API_KEY = 'key'; });
after(async () => {
  config.LIVEKIT_URL = original.url; config.LIVEKIT_API_KEY = original.key;
  resetCallRoomSync();
  await pool.end();
});

async function sharer(prefix: string, turbo: boolean) {
  const user = await makeUser(prefix);
  if (turbo) {
    await db.transaction((tx) => grantTurbo(tx, { userId: user.id, period: { durationMs: 24 * 60 * 60 * 1000 }, source: 'admin', grantedBy: null, reason: 'teste' }));
    await turboChanged(user.id);
  }
  return joinNew(user).participant;
}

describe('screen shares past the free plan (real Postgres)', () => {
  it('pauses one above 1080p from an account without Turbo, and leaves Turbo and 1080p alone', async () => {
    const conversationId = crypto.randomUUID();
    const room = roomNameFor(conversationId);
    const free = await sharer('sharefree', false);
    const paid = await sharer('shareturbo', true);
    const fits = await sharer('sharefits', false);
    const portrait = await sharer('shareport', false);
    try {
      for (const p of [free, paid, fits, portrait]) setCallConversationId(p, conversationId);
      const screen = (sid: string, width: number, height: number) => ({ sid, source: TrackSource.SCREEN_SHARE, muted: false, width, height });
      const muted: string[] = [];
      await sweepCallRooms({
        listRooms: async () => [{ name: room }],
        listParticipants: async () => [
          { identity: free.id, tracks: [screen('TR_free', 2560, 1440)] },
          { identity: paid.id, tracks: [screen('TR_paid', 2560, 1440)] },
          { identity: fits.id, tracks: [screen('TR_fits', 1920, 1080)] },
          { identity: portrait.id, tracks: [screen('TR_portrait', 1080, 1920)] },
        ],
        removeParticipant: async () => {},
        mutePublishedTrack: async (_room, identity, sid) => { muted.push(`${identity}/${sid}`); },
      });
      assert.deepEqual(muted, [`${free.id}/TR_free`]);
    } finally {
      for (const p of [free, paid, fits, portrait]) cleanupParticipant(p);
    }
  });
});
