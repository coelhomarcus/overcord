import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { config } from '../../src/config/env.js';
import { createApp } from '../../src/http/app.js';
import { createSession } from '../../src/modules/auth/session.js';
import { makeUser, pool } from './helpers.js';

let app: FastifyInstance;
before(async () => { app = createApp(); await app.ready(); });
after(async () => { await app.close(); await pool.end(); });

async function asUser(userId: string) {
  const token = (await createSession(userId)).rawToken;
  return { cookie: `${config.SESSION_COOKIE}=${token}` };
}

// The app is only in Portuguese. A tab opened before that release still has a language picker, and it
// rolls the choice back when saving fails, so the old route answers instead of disappearing.
describe('account language from an older client (real Postgres)', () => {
  it('accepts any language and changes nothing', async () => {
    const user = await makeUser('loc');
    const headers = await asUser(user.id);
    for (const locale of ['en-US', 'pt-BR', 'fr-FR', null]) {
      const patch = await app.inject({ method: 'PATCH', url: '/api/me/locale', headers, payload: { locale } });
      assert.equal(patch.statusCode, 200, String(locale));
      assert.deepEqual(patch.json(), { locale: 'pt-BR' });
    }
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers });
    assert.equal(me.statusCode, 200);
    assert.equal('locale' in me.json().user, false);
  });

  it('requires a session', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/api/me/locale', payload: { locale: 'en-US' } });
    assert.equal(res.statusCode, 401);
  });
});
