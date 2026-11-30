import { test, expect } from '../../fixtures/test';
import { enableAuthenticator, signInAdminThroughApi } from '../../fixtures/admin';
import { ADMIN_URL, grantAdmin } from '../../stack/stack';

const adminHeaders = { origin: ADMIN_URL };

test.describe('support tickets', () => {
  test('a ticket opened from the top bar is answered in the admin site and continued in the app', async ({ users }) => {
    const alice = await users.create('alice');
    const admin = await users.create('admin');
    await enableAuthenticator(admin);
    grantAdmin(admin.username);
    await signInAdminThroughApi(admin);

    const a = await alice.app();
    await a.goto('/channels/@me');
    await a.page.getByRole('button', { name: 'Suporte', exact: true }).click();
    await a.page.getByRole('button', { name: 'Novo ticket' }).click();
    await a.page.getByRole('radio', { name: /Conta/ }).click();
    await a.page.getByLabel('Assunto').fill('Código não chega no teste');
    await a.page.getByLabel('Mensagem').fill('O código de duas etapas não chega no meu e-mail.');
    await a.page.getByRole('button', { name: 'Abrir ticket' }).click();
    await expect(a.page.getByText('A equipe vai responder em breve.')).toBeVisible();

    const list = await (await admin.api.get(`${ADMIN_URL}/api/admin/support?status=open`)).json() as { items: { id: string; subject: string }[] };
    const ticket = list.items.find((t) => t.subject === 'Código não chega no teste');
    expect(ticket, 'the admin sees the ticket').toBeTruthy();

    // the answer reaches the open conversation at once, through support-updated
    const replied = await admin.api.post(`${ADMIN_URL}/api/admin/support/${ticket!.id}/reply`, {
      data: { body: 'Confira a caixa de spam.', status: 'waiting_user' }, headers: adminHeaders,
    });
    expect(replied.ok(), await replied.text()).toBe(true);
    const messages = a.page.getByRole('list', { name: 'Mensagens' });
    await expect(messages.getByText('Confira a caixa de spam.')).toBeVisible();
    await expect(a.page.getByText('Aguardando você')).toBeVisible();

    await a.page.getByLabel('Responder').fill('Achei, obrigado!');
    await a.page.getByRole('button', { name: 'Enviar resposta' }).click();
    await expect(messages.getByText('Achei, obrigado!')).toBeVisible();

    const detail = await (await admin.api.get(`${ADMIN_URL}/api/admin/support/${ticket!.id}`)).json() as { ticket: { status: string }; messages: { body: string }[] };
    expect(detail.ticket.status).toBe('open');
    expect(detail.messages.map((m) => m.body)).toEqual(['O código de duas etapas não chega no meu e-mail.', 'Confira a caixa de spam.', 'Achei, obrigado!']);
  });
});
