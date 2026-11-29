import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword, needsRehash, DUMMY_HASH } from '../../../src/modules/auth/password.js';

/** A hash in the scrypt format accounts had before argon2id. */
function legacyScryptHash(password: string, N = 32768): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$8$1$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

describe('hashPassword / verifyPassword', () => {
  test('the right password verifies true', async () => {
    const hash = await hashPassword('correta-123');
    assert.equal(await verifyPassword('correta-123', hash), true);
  });

  test('the wrong password verifies false', async () => {
    const hash = await hashPassword('correta-123');
    assert.equal(await verifyPassword('errada-456', hash), false);
  });

  test('the hash is argon2id with 64 MiB and three passes', async () => {
    const hash = await hashPassword('qualquer');
    assert.match(hash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  });

  test('two identical passwords produce different hashes (random salt)', async () => {
    const [a, b] = await Promise.all([hashPassword('mesma-senha'), hashPassword('mesma-senha')]);
    assert.notEqual(a, b);
  });

  test('a scrypt hash from before argon2id still verifies', async () => {
    const legacy = legacyScryptHash('antiga-123');
    assert.equal(await verifyPassword('antiga-123', legacy), true);
    assert.equal(await verifyPassword('outra-456', legacy), false);
  });

  test('never throws against a corrupted hash/unknown format — just fails verification', async () => {
    await assert.doesNotReject(async () => {
      assert.equal(await verifyPassword('qualquer', 'nao-e-um-hash'), false);
      assert.equal(await verifyPassword('qualquer', '$argon2id$v=19$m=65536,t=3,p=1$curto'), false);
      assert.equal(await verifyPassword('qualquer', null), false);
      assert.equal(await verifyPassword('qualquer', undefined), false);
    });
  });

  test('rejects absurd parameters (protection against DoS via a corrupted row)', async () => {
    assert.equal(await verifyPassword('qualquer', `$argon2id$v=19$m=${2 ** 22},t=3,p=1$${'A'.repeat(43)}$${'B'.repeat(43)}`), false);
    assert.equal(await verifyPassword('qualquer', `$argon2id$v=19$m=65536,t=1000,p=1$${'A'.repeat(43)}$${'B'.repeat(43)}`), false);
    assert.equal(await verifyPassword('qualquer', `scrypt$${2 ** 21}$8$1$${'a'.repeat(22)}$${'b'.repeat(86)}`), false);
  });

  test('DUMMY_HASH has the current parameters, but never matches any password', async () => {
    assert.match(DUMMY_HASH, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    assert.equal(needsRehash(DUMMY_HASH), false);
    assert.equal(await verifyPassword('qualquer-coisa', DUMMY_HASH), false);
  });

  test('checking DUMMY_HASH takes about as long as checking a real hash', async () => {
    const real = await hashPassword('senha-real');
    const time = async (hash: string) => {
      const start = performance.now();
      await verifyPassword('senha-real', hash);
      return performance.now() - start;
    };
    const [realMs, dummyMs] = [await time(real), await time(DUMMY_HASH)];
    assert.ok(dummyMs > realMs / 3, `dummy ${dummyMs}ms vs real ${realMs}ms`);
  });
});

describe('needsRehash', () => {
  test('a hash with the current parameters does not need a rehash', async () => {
    assert.equal(needsRehash(await hashPassword('senha')), false);
  });

  test('a scrypt hash needs a rehash, so the next login migrates it', () => {
    assert.equal(needsRehash(legacyScryptHash('senha', 1024)), true);
  });

  test('argon2id with less memory or fewer passes needs a rehash', () => {
    const tail = `${'A'.repeat(43)}$${'B'.repeat(43)}`;
    assert.equal(needsRehash(`$argon2id$v=19$m=19456,t=3,p=1$${tail}`), true);
    assert.equal(needsRehash(`$argon2id$v=19$m=65536,t=2,p=1$${tail}`), true);
  });

  test('unknown/empty format counts as "needs rehash" (fail safe)', () => {
    assert.equal(needsRehash('lixo'), true);
    assert.equal(needsRehash(null), true);
    assert.equal(needsRehash(undefined), true);
  });
});
