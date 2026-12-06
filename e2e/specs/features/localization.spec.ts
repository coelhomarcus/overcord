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
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('pt-BR');

  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Aparência', exact: true })).toBeAttached();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Idioma', exact: true })).toHaveValue('pt-BR');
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

  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('pt-BR');
  await expect(page.getByRole('link', { name: 'Auditoria', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Idioma', exact: true })).toHaveValue('pt-BR');

  const app = await admin.app();
  await expect(app.page.getByRole('heading', { name: 'Friends', exact: true })).toBeVisible();
});
