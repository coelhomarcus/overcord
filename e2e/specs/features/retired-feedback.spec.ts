import { enableAuthenticator, signInAdminThroughApi } from '../../fixtures/admin';
import { expect, test } from '../../fixtures/test';
import { ADMIN_URL, BASE_URL, grantAdmin } from '../../stack/stack';

test('retired feedback routes are gone from the app and administration', async ({ users }) => {
  const member = await users.create('member');
  const admin = await users.create('admin');
  await enableAuthenticator(admin);
  grantAdmin(admin.username);
  await signInAdminThroughApi(admin);

  const app = await member.app();
  await app.goto('/feedback');
  await expect(app.page).toHaveURL(`${BASE_URL}/`);
  await expect(app.page.getByRole('button', { name: 'Turbo', exact: true })).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'Feedback', exact: true })).toHaveCount(0);

  const panel = await admin.context.newPage();
  await panel.goto(`${ADMIN_URL}/admin/feedback`);
  await expect(panel).toHaveURL(`${ADMIN_URL}/admin`);
  await expect(panel.getByRole('link', { name: 'Suporte', exact: true })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Feedback', exact: true })).toHaveCount(0);

  const retiredRoutes = await Promise.all([
    member.api.get('/api/feedback'),
    member.api.post('/api/feedback', { data: { category: 'idea', title: 'Teste', body: 'Uma sugestão de teste.' } }),
    member.api.post('/api/feedback/seen'),
    admin.api.get(`${ADMIN_URL}/api/admin/feedback`),
    admin.api.post(`${ADMIN_URL}/api/admin/feedback/00000000-0000-4000-8000-000000000001/review`, {
      headers: { origin: ADMIN_URL }, data: { status: 'approved', response: '' },
    }),
  ]);
  expect(retiredRoutes.map((response) => response.status())).toEqual([404, 404, 404, 404, 404]);
});
