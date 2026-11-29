import { expect } from '@playwright/test';
import { enableAuthenticator, signInAdminThroughApi } from './admin';
import type { User, Users } from './test';
import { ADMIN_URL, grantAdmin } from '../stack/stack';

/** Gives `member` a week of Turbo the way the team does, from the administration site: an
 * administrator of its own makes the grant, so the spec's accounts stay as they were. */
export async function giveTurbo(users: Users, member: User, admin?: User): Promise<void> {
  const granter = admin ?? await users.create('turboadm');
  if (!admin) {
    await enableAuthenticator(granter);
    grantAdmin(granter.username);
  }
  await signInAdminThroughApi(granter);
  const grant = await granter.api.post(`${ADMIN_URL}/api/admin/users/${member.id}/turbo`, {
    headers: { origin: ADMIN_URL }, data: { duration: '7d', reason: 'Teste do Turbo' },
  });
  expect(grant.ok(), await grant.text()).toBe(true);
}
