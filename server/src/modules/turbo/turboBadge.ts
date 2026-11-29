import { listUserBadges } from '../badges/badgesRepository.js';
import { turboSince } from './turboRepository.js';

/** The badges a profile shows, first: the Turbo badge while the account holds Turbo. It is worked out
 * from the grants on every read, never stored, so it is gone the moment Turbo ends or is taken back. */
export async function profileBadges(userId: string): Promise<{ id: string; grantedAt: string }[]> {
  const [since, held] = await Promise.all([turboSince(userId), listUserBadges(userId)]);
  const badges = held.map(({ id, grantedAt }) => ({ id: id as string, grantedAt }));
  return since ? [{ id: 'turbo', grantedAt: since.toISOString() }, ...badges] : badges;
}
