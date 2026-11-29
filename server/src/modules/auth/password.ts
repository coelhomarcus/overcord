import crypto from 'node:crypto';

// Password hashing with argon2id through Bun's built-in `Bun.password`: no new dependency, no native module to
// compile, and the work runs on Bun's thread pool, so a login never blocks the process that holds every socket.
// The stored value is the standard PHC string, which carries its own parameters:
//
//   $argon2id$v=19$m=<KiB>,t=<passes>,p=<lanes>$<salt>$<hash>
//
// 64 MiB and three passes follow OWASP's argon2id recommendation. Accounts hashed earlier with scrypt still
// sign in, and their next login rehashes them (`needsRehash`).

// The server only runs on Bun; @types/node has no `Bun`, so this names the part used here.
declare const Bun: {
  password: {
    hash(password: string, options: { algorithm: 'argon2id'; memoryCost: number; timeCost: number }): Promise<string>;
    verify(password: string, hash: string): Promise<boolean>;
  };
};

const ARGON2 = { memoryCost: 64 * 1024, timeCost: 3, parallelism: 1 };
// A corrupt or forged row must not turn one login into an absurd memory or CPU request.
const ARGON2_LIMITS = { memoryCost: 256 * 1024, timeCost: 10, parallelism: 8 };
const ARGON2_RE = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/;

type Argon2Params = { memoryCost: number; timeCost: number; parallelism: number };

function argon2Params(encoded: string): Argon2Params | null {
  const match = ARGON2_RE.exec(encoded);
  if (!match) return null;
  const [memoryCost, timeCost, parallelism] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (memoryCost > ARGON2_LIMITS.memoryCost || timeCost > ARGON2_LIMITS.timeCost || parallelism > ARGON2_LIMITS.parallelism) return null;
  return { memoryCost, timeCost, parallelism };
}

export function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: 'argon2id', memoryCost: ARGON2.memoryCost, timeCost: ARGON2.timeCost });
}

/** Never throws — a corrupt row or unknown format just fails verification,
 * doesn't crash the login handler. */
export async function verifyPassword(password: string, encoded: string | null | undefined): Promise<boolean> {
  try {
    const value = String(encoded || '');
    if (value.startsWith('scrypt$')) return await verifyLegacyScrypt(password, value);
    if (!argon2Params(value)) return false;
    return await Bun.password.verify(password, value);
  } catch {
    return false;
  }
}

/** "Fake" hash with the current parameters — used when the username doesn't exist, to spend the same time as a
 * real check so login response time doesn't leak which usernames exist. Random bytes in Bun's own salt and hash
 * lengths: it verifies like any stored hash and matches no password. */
export const DUMMY_HASH = `$argon2id$v=19$m=${ARGON2.memoryCost},t=${ARGON2.timeCost},p=${ARGON2.parallelism}$${phcBase64(crypto.randomBytes(32))}$${phcBase64(crypto.randomBytes(32))}`;

/** True if the hash is scrypt or argon2id with weaker parameters than current — call after a successful login
 * to rehash with up-to-date cost. */
export function needsRehash(encoded: string | null | undefined): boolean {
  const params = argon2Params(String(encoded || ''));
  if (!params) return true;
  return params.memoryCost < ARGON2.memoryCost || params.timeCost < ARGON2.timeCost;
}

/** PHC strings use standard base64 without padding. */
function phcBase64(buf: Buffer): string {
  return buf.toString('base64').replace(/=+$/, '');
}

// ---- scrypt, the format before argon2id: verified only, so those accounts can sign in once and migrate ----
//
//   scrypt$N$r$p$<salt base64url>$<hash base64url>

// scrypt requires maxmem >= ~128*N*r*2 or it throws "memory limit exceeded".
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

function scryptAsync(password: string, salt: Buffer, keylen: number, opts: crypto.ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, opts, (err, derived) => {
      if (err) reject(err); else resolve(derived);
    });
  });
}

async function verifyLegacyScrypt(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split('$');
  if (parts.length !== 6) return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(N) || N < 1024 || N > 2 ** 15) return false;
  if (!Number.isInteger(r) || r < 1 || r > 32) return false;
  if (!Number.isInteger(p) || p < 1 || p > 16) return false;
  const salt = Buffer.from(parts[4]!, 'base64url');
  const stored = Buffer.from(parts[5]!, 'base64url');
  if (stored.length === 0) return false;
  const derived = await scryptAsync(password, salt, stored.length, { N, r, p, maxmem: SCRYPT_MAXMEM });
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}
