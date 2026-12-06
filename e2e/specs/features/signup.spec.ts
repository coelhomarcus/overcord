import { randomBytes } from 'node:crypto';
import type { Browser, Page } from '@playwright/test';
import { test, expect, preferPortuguese } from '../../fixtures/test';
import { BASE_URL, emailCount, registrationCode, sql, waitForEmailCode, waitForEmailLink } from '../../stack/stack';

// Sign-ups wait for their email in the stack (EMAIL_CONFIRMATION_REQUIRED=1 in e2e/docker/compose.yml): the
// account exists once the emailed code or link comes back.

const LINK = /http:\/\/localhost:8080\/register\/confirm#[A-Za-z0-9_-]{43}/;

async function openForm(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
  await preferPortuguese(context);
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Registre-se' }).click();
  return page;
}

async function fillForm(page: Page, fields: { email: string; username: string; password: string }) {
  await page.getByLabel('E-mail').fill(fields.email);
  await page.getByLabel('Nome de usuário').fill(fields.username);
  await page.getByLabel('Senha', { exact: true }).fill(fields.password);
  await page.getByLabel('Código de convite').fill(registrationCode());
  await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
}

function newPerson(prefix = 'novo') {
  const username = `${prefix}${randomBytes(4).toString('hex')}`;
  return { username, email: `${username}@example.test`, password: randomBytes(12).toString('hex') };
}

/** In the app as `username`: the waiting screen, which also names the username, is gone. */
async function expectInApp(page: Page, username: string) {
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeHidden();
  await expect(page.getByText(username).first()).toBeVisible();
  expect((await page.context().request.get('/api/auth/me')).ok()).toBe(true);
}

const accounts = (username: string) => Number(sql(`select count(*) from users where username = '${username}'`));

test.describe('sign-up with email confirmation', () => {
  test('the account only exists once the emailed code is typed on the waiting screen', async ({ browser }) => {
    const person = newPerson();
    const page = await openForm(browser);
    // the address goes in with capitals and spaces, as people type it
    await fillForm(page, { ...person, email: `  ${person.email.toUpperCase()} ` });
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    await expect(page.getByText(`Enviamos um código e um link para ${person.email}.`, { exact: false })).toBeVisible();
    expect(accounts(person.username)).toBe(0);
    expect((await page.context().request.get('/api/auth/me')).status()).toBe(401);

    // a reload comes back to the same screen
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();

    await page.getByLabel('Código de confirmação').pressSequentially(await waitForEmailCode(person.email, 0));
    await expectInApp(page, person.username);
    expect(accounts(person.username)).toBe(1);
    await page.context().close();
  });

  test('the link opened on another device confirms, and the waiting screen signs in on its own', async ({ browser }) => {
    const person = newPerson();
    const page = await openForm(browser);
    await fillForm(page, person);
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    const link = await waitForEmailLink(person.email, 0, LINK);

    const phone = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await preferPortuguese(phone);
    const phonePage = await phone.newPage();
    await phonePage.goto(link);
    await expect(phonePage.getByRole('heading', { name: 'E-mail confirmado' })).toBeVisible();
    await expect(phonePage.getByText(`A conta @${person.username} está pronta.`, { exact: false })).toBeVisible();
    expect((await phone.request.get('/api/auth/me')).status()).toBe(401);

    // the waiting screen polls, so it enters without the person doing anything
    await expectInApp(page, person.username);

    // the same link again says it was already used
    const again = await phone.newPage();
    await again.goto(link);
    await expect(again.getByRole('heading', { name: 'E-mail já confirmado' })).toBeVisible();

    // the phone opened the link, so it signs in with the password alone (no new-browser code)
    await again.getByRole('button', { name: 'Entrar', exact: true }).click();
    const seen = await emailCount(person.email);
    await again.getByLabel('Usuário').fill(person.username);
    await again.getByLabel('Senha', { exact: true }).fill(person.password);
    await again.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(again.getByRole('heading', { name: 'Boas-vindas de volta!' })).toBeHidden();
    // the phone layout opens on the conversations, which do not name the account: its session says who it is
    await expect.poll(async () => (await (await phone.request.get('/api/auth/me')).json()).user?.username ?? null).toBe(person.username);
    await expect(again.getByRole('heading', { name: 'Confirme que é você' })).toHaveCount(0);
    expect(await emailCount(person.email)).toBe(seen);
    await phone.close();
    await page.context().close();
  });

  test('a failed email keeps the sign-up, and the resend button sends it', async ({ browser }) => {
    // the stack's mail sink refuses the first email to this address (e2e/docker/mailsink.mjs)
    const person = newPerson();
    const failing = { ...person, email: `falha-uma-vez-${person.email}` };
    const page = await openForm(browser);
    await fillForm(page, failing);
    await expect(page.getByText('Não conseguimos enviar o e-mail agora.', { exact: false })).toBeVisible();
    expect(await emailCount(failing.email)).toBe(0);

    await page.getByRole('button', { name: 'Reenviar e-mail' }).click();
    await expect(page.getByRole('button', { name: 'E-mail reenviado' })).toBeVisible();
    await page.getByLabel('Código de confirmação').pressSequentially(await waitForEmailCode(failing.email, 0));
    await expectInApp(page, person.username);
    await page.context().close();
  });

  test('a mistyped address is corrected from the waiting screen, keeping the same username', async ({ browser }) => {
    const person = newPerson();
    const typo = `${person.username}@exmaple.test`;
    const page = await openForm(browser);
    await fillForm(page, { ...person, email: typo });
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();

    await page.getByRole('button', { name: 'Corrigir e-mail' }).click();
    await expect(page.getByLabel('Nome de usuário')).toHaveValue(person.username);
    await page.getByLabel('E-mail').fill(person.email);
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(page.getByText(`Enviamos um código e um link para ${person.email}.`, { exact: false })).toBeVisible();
    await page.getByLabel('Código de confirmação').pressSequentially(await waitForEmailCode(person.email, 0));
    await expectInApp(page, person.username);
    await page.context().close();
  });

  test('signing in with the password of an unconfirmed sign-up leads to the waiting screen', async ({ browser }) => {
    const person = newPerson();
    const first = await openForm(browser);
    await fillForm(first, person);
    await expect(first.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    const code = await waitForEmailCode(person.email, 0);
    await first.context().close();

    // another browser, days later in spirit: the password is right, the email was never confirmed
    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const page = await context.newPage();
    await page.goto('/');
    await page.getByLabel('Usuário').fill(person.username);
    await page.getByLabel('Senha', { exact: true }).fill(person.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reenviar e-mail' })).toBeVisible();
    await page.getByLabel('Código de confirmação').pressSequentially(code);
    await expectInApp(page, person.username);
    await context.close();
  });
});
