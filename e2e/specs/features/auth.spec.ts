import { test, expect, preferPortuguese } from '../../fixtures/test';
import { BASE_URL, emailCount, registrationCode, waitForEmailCode, waitForEmailLink } from '../../stack/stack';
import { appCode, rememberAuthenticator } from '../../fixtures/totp';

test.describe('auth', () => {
  test('a new account lands in the app and keeps its session across a reload', async ({ users }) => {
    const alice = await users.create('alice');
    const page = await alice.page();
    await expect(page.getByText(alice.username).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(alice.username).first()).toBeVisible();
  });

  test('sign-up without the right invitation code is refused', async ({ playwright }) => {
    const api = await playwright.request.newContext({ baseURL: BASE_URL });
    const response = await api.post('/api/auth/register', {
      data: { username: `nocode${Date.now() % 100000}`, email: 'nocode@example.test', password: 'abcdefgh123', confirmPassword: 'abcdefgh123', code: 'wrong' },
    });
    expect(response.status()).toBe(403);
    expect((await response.json()).error.code).toBe('invalid_code');
    await api.dispose();
  });

  test('a password from a known breach is refused at sign-up and in Settings', async ({ users, browser }) => {
    // the stack's stand-in for Have I Been Pwned lists this one password (e2e/docker/mailsink.mjs)
    const breached = 'senha-vazada-e2e';
    const refusal = 'Essa senha apareceu em vazamentos de dados de outros sites. Escolha uma senha diferente.';
    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Registre-se' }).click();
    const username = `pwned${Date.now() % 100000}`;
    await page.getByLabel('E-mail').fill(`${username}@example.test`);
    await page.getByLabel('Nome de usuário').fill(username);
    await page.getByLabel('Senha', { exact: true }).fill(breached);
    await page.getByLabel('Código de convite').fill(registrationCode());
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    await expect(page.getByText(refusal)).toBeVisible();
    await page.getByLabel('Senha', { exact: true }).fill(`${breached}-nao`);
    await page.getByRole('button', { name: 'Criar conta', exact: true }).click();
    // the stack waits for the email to be confirmed (signup.spec.ts covers that step)
    await page.getByLabel('Código de confirmação').pressSequentially(await waitForEmailCode(`${username}@example.test`, 0));
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeHidden();
    await expect(page.getByText(username).first()).toBeVisible();
    await context.close();

    const alice = await users.create('alice');
    const change = await alice.api.post('/api/auth/password', { data: { currentPassword: alice.password, newPassword: breached } });
    expect(change.status()).toBe(400);
    expect((await change.json()).error.code).toBe('breached_password');
    expect((await alice.api.post('/api/auth/login', { data: { username: alice.username, password: alice.password } })).ok()).toBe(true);
  });

  test('the old address undoes an email change: its email back, a new password, every session ended', async ({ users, browser }) => {
    const alice = await users.create('alice');
    const oldEmail = `${alice.username}@example.test`;
    const newEmail = `moved-${alice.username}@example.test`;
    const seenNew = await emailCount(newEmail);
    expect((await alice.api.post('/api/auth/email/change/request', { data: { email: newEmail, password: alice.password } })).ok()).toBe(true);
    const code = await waitForEmailCode(newEmail, seenNew);
    const seenOld = await emailCount(oldEmail);
    expect((await alice.api.post('/api/auth/email/change/confirm', { data: { email: newEmail, code } })).ok()).toBe(true);
    const link = await waitForEmailLink(oldEmail, seenOld, /http:\/\/localhost:8080\/account\/email\/undo#[A-Za-z0-9_-]{43}/);

    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const page = await context.newPage();
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Desfazer troca de e-mail' })).toBeVisible();
    const newPassword = `${alice.password}-de-volta`;
    await page.getByLabel('Nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Desfazer troca', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'E-mail restaurado' })).toBeVisible();
    expect((await alice.api.get('/api/auth/me')).status()).toBe(401);

    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByLabel('Usuário')).toBeVisible();

    // the same link works once (in its own tab: the app shows every page at `/`, so a reload would reopen it)
    const again = await context.newPage();
    await again.goto(link);
    await again.getByLabel('Nova senha').fill(`${newPassword}-2`);
    await again.getByRole('button', { name: 'Desfazer troca', exact: true }).click();
    await expect(again.getByText(/Este link expirou ou já foi usado/)).toBeVisible();
    await again.close();

    await page.getByLabel('Usuário').fill(alice.username);
    await page.getByLabel('Senha', { exact: true }).fill(newPassword);
    const seenLogin = await emailCount(oldEmail);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    // this browser never signed in to the account: the restored address gets its code
    await page.getByLabel('Código de verificação').pressSequentially(await waitForEmailCode(oldEmail, seenLogin));
    await expect(page.getByText(alice.username).first()).toBeVisible();
    expect((await context.request.get('/api/auth/me')).ok()).toBe(true);
    expect((await (await context.request.get('/api/auth/me')).json()).user.email).toBe(oldEmail);
    await context.close();
  });

  test('logging in through the form: a wrong password is refused, a new browser confirms by email and is remembered', async ({ users, browser }) => {
    const alice = await users.create('alice');
    const email = `${alice.username}@example.test`;
    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const page = await context.newPage();
    await page.goto('/');

    await page.getByLabel('Usuário').fill(alice.username);
    await page.getByLabel('Senha', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('Usuário ou senha inválidos.')).toBeVisible();

    await page.getByLabel('Senha', { exact: true }).fill(alice.password);
    let seen = await emailCount(email);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme que é você' })).toBeVisible();
    expect((await context.request.get('/api/auth/me')).status()).toBe(401);
    await page.getByLabel('Código de verificação').pressSequentially(await waitForEmailCode(email, seen));
    await expect(page.getByText(alice.username).first()).toBeVisible();

    // the same browser, signed out, gets back in with the password alone
    expect((await context.request.post('/api/auth/logout', { data: {} })).ok()).toBe(true);
    seen = await emailCount(email);
    const again = await context.request.post('/api/auth/login', { data: { username: alice.username, password: alice.password } });
    expect((await again.json()).user?.username).toBe(alice.username);
    expect(await emailCount(email)).toBe(seen);
    await context.close();
  });

  test('logging out ends the session and keeps the remembered browser', async ({ users }) => {
    const account = await users.create('alice');
    const alice = await users.login(account.username, account.password);
    const device = (await alice.context.cookies(BASE_URL)).find(({ name }) => name === 'overcord-device');
    expect(device).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
    expect(device!.expires).toBeGreaterThan(Date.now() / 1000);
    expect((await alice.api.get('/api/auth/me')).status()).toBe(200);
    expect((await alice.api.post('/api/auth/logout', { data: {} })).ok()).toBe(true);
    expect((await alice.api.get('/api/auth/me')).status()).toBe(401);
    expect(await alice.context.cookies(BASE_URL)).toContainEqual(device);
  });

  test('recovering a password with an emailed code signs out only that account', async ({ users, browser }) => {
    const alice = await users.create('alice');
    const bob = await users.create('bob');
    const email = `${alice.username}@example.test`;
    const seen = await emailCount(email);
    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const page = await context.newPage();
    await page.goto('/');

    await page.getByRole('button', { name: 'Esqueceu sua senha?' }).click();
    await page.getByRole('textbox', { name: 'E-mail ou nome de usuário' }).fill(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await page.getByLabel('Código de recuperação').pressSequentially(await waitForEmailCode(email, seen));
    const newPassword = `${alice.password}-new`;
    await page.getByLabel('Nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Alterar senha' }).click();
    await expect(page.getByRole('heading', { name: 'Senha alterada' })).toBeVisible();

    expect((await alice.api.get('/api/auth/me')).status()).toBe(401);
    expect((await bob.api.get('/api/auth/me')).status()).toBe(200);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.getByLabel('Usuário').fill(alice.username);
    await page.getByLabel('Senha', { exact: true }).fill(newPassword);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText(alice.username).first()).toBeVisible();
    await context.close();
  });

  test('authenticator app: set up in Settings with a QR key, then its code or a recovery code signs in', async ({ users, browser }) => {
    const alice = await users.create('alice');
    const page = await alice.page();
    await page.goto('/settings/security');

    await page.getByRole('button', { name: 'Configurar', exact: true }).click();
    await page.getByLabel('Senha atual').fill(alice.password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('img', { name: 'QR code para o app autenticador' })).toBeVisible();
    const key = await page.getByText(/^[A-Z2-7]{4}( [A-Z2-7]{4}){7}$/).textContent();
    rememberAuthenticator(alice.username, key!);
    await page.getByLabel('Código do app').pressSequentially(await appCode(alice.username));
    const codes = page.getByRole('list', { name: 'Códigos de recuperação' });
    await expect(codes.getByRole('listitem')).toHaveCount(10);
    const recoveryCode = await codes.getByRole('listitem').first().textContent();
    await page.getByRole('button', { name: 'Guardei os códigos', exact: true }).click();
    await expect(page.getByText(/Restam 10 códigos de recuperação/)).toBeVisible();

    for (const proof of ['app', 'recovery'] as const) {
      const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
      await preferPortuguese(context);
      const other = await context.newPage();
      await other.goto('/');
      await other.getByLabel('Usuário').fill(alice.username);
      await other.getByLabel('Senha', { exact: true }).fill(alice.password);
      await other.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(other.getByText(/Abra seu app autenticador/)).toBeVisible();
      if (proof === 'app') {
        await other.getByLabel('Código de verificação').pressSequentially(await appCode(alice.username));
      } else {
        await other.getByRole('button', { name: 'Usar um código de recuperação', exact: true }).click();
        await other.getByLabel('Código de recuperação').fill(recoveryCode!);
        await other.getByRole('button', { name: 'Confirmar', exact: true }).click();
      }
      await expect(other.getByText(alice.username).first()).toBeVisible();
      expect((await context.request.get('/api/auth/me')).status()).toBe(200);
      await context.close();
    }
  });

  test('two-step login: turned on in Settings with the emailed code, then asked for at the next login', async ({ users, browser }) => {
    const alice = await users.create('alice');
    const email = `${alice.username}@example.test`;
    const page = await alice.page();
    await page.goto('/settings/security');

    const toggle = page.getByRole('switch', { name: 'Código por e-mail ao entrar' });
    await toggle.click();
    await page.getByLabel('Senha atual').fill(alice.password);
    let seen = await emailCount(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await page.getByLabel('Código de ativação').pressSequentially(await waitForEmailCode(email, seen));
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    const context = await browser.newContext({ baseURL: BASE_URL, locale: 'pt-BR' });
    await preferPortuguese(context);
    const other = await context.newPage();
    await other.goto('/');
    await other.getByLabel('Usuário').fill(alice.username);
    await other.getByLabel('Senha', { exact: true }).fill(alice.password);
    seen = await emailCount(email);
    await other.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(other.getByText('Verificação em duas etapas')).toBeVisible();
    const code = await waitForEmailCode(email, seen);
    expect((await context.request.get('/api/auth/me')).status()).toBe(401);

    await other.getByLabel('Código de verificação').pressSequentially(code === '000000' ? '111111' : '000000');
    await expect(other.getByText('Código inválido.')).toBeVisible();
    await other.getByLabel('Código de verificação').pressSequentially(code);
    await expect(other.getByText(alice.username).first()).toBeVisible();
    expect((await context.request.get('/api/auth/me')).status()).toBe(200);
    await context.close();
  });

  test('two-step login: turning it off takes a code sent to the account email, not just the password', async ({ users }) => {
    const alice = await users.create('alice');
    const email = `${alice.username}@example.test`;
    const page = await alice.page();
    await page.goto('/settings/security');

    const toggle = page.getByRole('switch', { name: 'Código por e-mail ao entrar' });
    await toggle.click();
    await page.getByLabel('Senha atual').fill(alice.password);
    let seen = await emailCount(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    await page.getByLabel('Código de ativação').pressSequentially(await waitForEmailCode(email, seen));
    await expect(toggle).toHaveAttribute('aria-checked', 'true');

    await toggle.click();
    await page.getByLabel('Senha atual').fill(alice.password);
    seen = await emailCount(email);
    await page.getByRole('button', { name: 'Enviar código' }).click();
    const code = await waitForEmailCode(email, seen);
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect((await (await alice.api.get('/api/auth/security')).json()).twoFactorEnabled).toBe(true);

    await page.getByLabel('Código de desativação').pressSequentially(code);
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect((await (await alice.api.get('/api/auth/security')).json()).twoFactorEnabled).toBe(false);
  });

  test('ending another session from the list signs that browser out on the spot', async ({ users }) => {
    const alice = await users.create('alice');
    const laptop = await alice.page();
    const phone = await users.login(alice.username, alice.password);
    const phonePage = await phone.page();
    await expect(phonePage.getByText(alice.username).first()).toBeVisible();

    await laptop.goto('/settings/security');
    const sessions = laptop.getByRole('list', { name: 'Sessões ativas' });
    await expect(sessions.getByRole('listitem')).toHaveCount(2);
    await expect(sessions.getByText('Esta sessão')).toBeVisible();
    await sessions.getByRole('button', { name: /^Encerrar sessão:/ }).click();
    await expect(sessions.getByRole('listitem')).toHaveCount(1);

    // no reload: the server cut the socket and told the tab, which shows the sign-in screen by itself
    await expect(phonePage.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
    expect((await phone.api.get('/api/auth/me')).status()).toBe(401);
    expect((await alice.api.get('/api/auth/me')).status()).toBe(200);
  });
});
