import { createServer } from '../../fixtures/api';
import { enableAuthenticator, signInAdminThroughApi } from '../../fixtures/admin';
import { expect, test } from '../../fixtures/test';
import { ADMIN_URL, grantAdmin } from '../../stack/stack';

test('the app defaults to English and remembers a language change', async ({ users }) => {
  const member = await users.create('member', { language: 'en' });
  const app = await member.app();
  const page = app.page;

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Friends', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Appearance', exact: true }).click();
  await page.getByRole('combobox', { name: 'Language', exact: true }).press('Enter');
  await page.getByRole('option', { name: 'Português (Brasil)', exact: true }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeAttached();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Idioma', exact: true })).toContainText('Português (Brasil)');
});

test('the admin uses its own language preference for sign-in and navigation', async ({ users }) => {
  const admin = await users.create('admin', { language: 'en' });
  await enableAuthenticator(admin);
  grantAdmin(admin.username);

  const page = await admin.context.newPage();
  await page.goto(ADMIN_URL);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible();
  await expect(page.getByLabel('Username', { exact: true })).toBeVisible();
  await signInAdminThroughApi(admin);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Audit log', exact: true })).toBeVisible();

  await page.getByRole('combobox', { name: 'Language', exact: true }).click();
  await page.getByRole('option', { name: 'Português (Brasil)', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Auditoria', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Idioma', exact: true })).toContainText('Português (Brasil)');

  const app = await admin.app();
  await expect(app.page.getByRole('heading', { name: 'Friends', exact: true })).toBeVisible();
});


test('the chat composer follows the chosen language', async ({ users }) => {
  const member = await users.create('member', { language: 'en' });
  const server = await createServer(member.api, 'E2E translated chat');
  const app = await member.app();
  const page = app.page;
  const channel = `/channels/${server.id}/${server.text.id}`;

  await page.goto(channel);
  await expect(page.getByPlaceholder(`Message #${server.text.name}`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Insert emoji', exact: true })).toBeAttached();

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Appearance', exact: true }).click();
  await page.getByRole('combobox', { name: 'Language', exact: true }).click();
  await page.getByRole('option', { name: 'Português (Brasil)', exact: true }).click();
  await page.goto(channel);
  await expect(page.getByPlaceholder(`Conversar em #${server.text.name}`)).toBeVisible();
});
