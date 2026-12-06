import { test, expect } from '../../fixtures/test';
import { enableAuthenticator, signInAdminThroughApi } from '../../fixtures/admin';
import { ADMIN_URL, grantAdmin } from '../../stack/stack';

const adminHeaders = { origin: ADMIN_URL };

test('the official account announces to everyone in a read-only DM tagged OFICIAL', async ({ users }) => {
  const alice = await users.create('alice');
  const admin = await users.create('admin');
  await enableAuthenticator(admin);
  grantAdmin(admin.username);
  await signInAdminThroughApi(admin);

  // one official account per database: an earlier run may have created it
  const before = await (await admin.api.get(`${ADMIN_URL}/api/admin/official`)).json() as { account: { username: string } | null };
  if (!before.account) {
    const created = await admin.api.post(`${ADMIN_URL}/api/admin/official`, { data: { username: 'overcord', displayName: 'Overcord' }, headers: adminHeaders });
    expect(created.ok(), await created.text()).toBe(true);
  }
  const renamed = await admin.api.patch(`${ADMIN_URL}/api/admin/official`, { data: { displayName: 'Overcord' }, headers: adminHeaders });
  expect(renamed.ok(), await renamed.text()).toBe(true);
  const { account } = await renamed.json() as { account: { username: string } };

  // nobody befriends it, so nobody writes back
  const request = await alice.api.post('/api/friend-requests', { data: { username: account.username } });
  expect(request.status()).toBe(404);

  const a = await alice.app();
  await a.goto('/channels/@me');
  const text = `Novidade do teste ${Date.now()}`;
  const sent = await admin.api.post(`${ADMIN_URL}/api/admin/official/announcements`, { data: { text }, headers: adminHeaders });
  expect(sent.ok(), await sent.text()).toBe(true);

  const dm = a.page.locator('li[data-conversation-id]').filter({ hasText: 'Overcord' });
  await expect(dm).toBeVisible({ timeout: 20_000 });
  await expect(dm.getByText('Oficial')).toBeVisible();
  await dm.getByRole('button').first().click();
  await a.expectMessage(text);
  await expect(a.message(text).getByText('Oficial')).toBeVisible();
  await expect(a.page.getByText(/Esta é a conta oficial do Overcord/)).toBeVisible();
  await expect(a.composer()).toHaveCount(0);
});
