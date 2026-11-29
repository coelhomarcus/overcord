import crypto from 'node:crypto';
import { config } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ component: 'breached-passwords' });

// Have I Been Pwned's Pwned Passwords range API, with k-anonymity: only the first five hex characters of the
// password's SHA-1 leave the server, and the answer lists every breached suffix under that prefix, which is
// compared here. `Add-Padding` makes every answer about the same size, so its length does not hint at the
// password either. The host is fixed by configuration, never by a user or a response, so this is a plain fetch
// rather than safeRequest.
//
// The check fails open: a slow or missing API lets the password through, since refusing every sign-up and
// password change while a third party is down would be worse than the occasional breached password.

const TIMEOUT_MS = 2000;
// A real answer is around 30 KB with padding; this only bounds a broken or hostile one.
const MAX_BODY_BYTES = 512 * 1024;

export type PwnedFetch = (url: string, init: RequestInit) => Promise<Response>;

/** True when the password is in a known breach. False when it is not, when the check is turned off, and when
 * the API could not answer in time. */
export async function isBreachedPassword(password: string, fetcher: PwnedFetch = fetch, baseUrl = config.PWNED_PASSWORDS_URL): Promise<boolean> {
  if (!baseUrl) return false;
  const sha1 = crypto.createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const response = await fetcher(`${baseUrl}/range/${prefix}`, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'Overcord' },
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      log.warn('pwned passwords answered with an error; letting the password through', { status: response.status });
      return false;
    }
    const body = await response.text();
    if (body.length > MAX_BODY_BYTES) return false;
    return rangeHasSuffix(body, suffix);
  } catch (err) {
    log.warn('pwned passwords did not answer; letting the password through', { err });
    return false;
  }
}

/** Each line is `SUFFIX:COUNT`. Padding lines have a count of 0 and are not breaches. */
export function rangeHasSuffix(body: string, suffix: string): boolean {
  for (const line of body.split('\n')) {
    const [lineSuffix, count] = line.trim().split(':');
    if (lineSuffix?.toUpperCase() === suffix && Number(count) > 0) return true;
  }
  return false;
}
