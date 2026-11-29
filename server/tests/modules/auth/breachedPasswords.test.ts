import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { isBreachedPassword, rangeHasSuffix, type PwnedFetch } from '../../../src/modules/auth/breachedPasswords.js';

const BASE = 'https://pwned.example.test';
const sha1 = (text: string) => crypto.createHash('sha1').update(text).digest('hex').toUpperCase();

/** Answers like the range API, listing `breached` (with a count) and a padding line (count 0). */
function rangeApi(breached: string[], seen: string[] = []): PwnedFetch {
  return async (url) => {
    seen.push(url);
    const prefix = url.slice(-5);
    const lines = breached.map(sha1).filter((hash) => hash.startsWith(prefix)).map((hash) => `${hash.slice(5)}:42`);
    lines.push(`${'0'.repeat(35)}:0`);
    return new Response(lines.join('\r\n'), { status: 200 });
  };
}

describe('isBreachedPassword', () => {
  it('refuses a password the range lists', async () => {
    assert.equal(await isBreachedPassword('senha-vazada', rangeApi(['senha-vazada']), BASE), true);
  });

  it('accepts a password the range does not list', async () => {
    assert.equal(await isBreachedPassword('outra-senha', rangeApi(['senha-vazada']), BASE), false);
  });

  it('sends only the first five characters of the SHA-1, and asks for padding', async () => {
    let init: RequestInit | undefined;
    const seen: string[] = [];
    const api = rangeApi([], seen);
    await isBreachedPassword('segredo', async (url, options) => { init = options; return api(url, options); }, BASE);
    assert.deepEqual(seen, [`${BASE}/range/${sha1('segredo').slice(0, 5)}`]);
    assert.ok(!seen[0]!.includes(sha1('segredo').slice(5)));
    assert.equal((init?.headers as Record<string, string>)['Add-Padding'], 'true');
  });

  it('lets the password through when the API fails, times out or is turned off', async () => {
    assert.equal(await isBreachedPassword('senha-vazada', async () => new Response('', { status: 503 }), BASE), false);
    assert.equal(await isBreachedPassword('senha-vazada', async () => { throw new DOMException('timeout', 'TimeoutError'); }, BASE), false);
    let called = false;
    assert.equal(await isBreachedPassword('senha-vazada', async () => { called = true; return new Response(''); }, ''), false);
    assert.equal(called, false);
  });
});

describe('rangeHasSuffix', () => {
  it('ignores padding lines, whose count is 0', () => {
    assert.equal(rangeHasSuffix('ABC:0\nDEF:3', 'ABC'), false);
    assert.equal(rangeHasSuffix('ABC:0\r\nDEF:3', 'DEF'), true);
  });
});
