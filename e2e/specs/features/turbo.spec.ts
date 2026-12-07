import { enableAuthenticator } from '../../fixtures/admin';
import { giveTurbo } from '../../fixtures/turbo';
import { acceptInvite, befriend, createInvite, createServer } from '../../fixtures/api';
import { squarePng } from '../../fixtures/images';
import { expect, test } from '../../fixtures/test';
import { grantAdmin } from '../../stack/stack';

const MB = 1024 * 1024;


test.describe('turbo', () => {
  test('the Turbo page opens from under Friends and turns active the moment an admin grants it', async ({ users }) => {
    const admin = await users.create('admin');
    const member = await users.create('member');
    await enableAuthenticator(admin);
    grantAdmin(admin.username);

    const app = await member.app();
    await app.page.goto('/channels/@me');
    await app.page.getByRole('button', { name: 'Turbo', exact: true }).click();
    await expect(app.page.getByRole('heading', { name: 'Mais Overcord com o Turbo' })).toBeVisible();
    await expect(app.page.getByRole('row', { name: /Envio de arquivos/ })).toContainText('Até 256MB');

    await expect(app.page.getByText('Peça para o admin').first()).toBeVisible();

    // the grant reaches the open page through `my-turbo`, without a reload
    const changed = app.waitForSocketEvent('my-turbo');
    await giveTurbo(users, member, admin);
    await changed;
    await expect(app.page.getByRole('heading', { name: 'Seu Turbo está ativo' })).toBeVisible();
  });

  test('a file over 8 MB offers Turbo, and goes once Turbo is granted', async ({ users }) => {
    const admin = await users.create('admin');
    const member = await users.create('member');
    await enableAuthenticator(admin);
    grantAdmin(admin.username);
    const server = await createServer(member.api, 'E2E Turbo uploads');

    // the server holds the limit whatever the page does
    const crafted = await member.api.post('/api/attachments/init', { data: { conversationId: server.text.id, fileName: 'grande.bin', mimeType: 'application/octet-stream', totalSize: 20 * MB } });
    expect(crafted.status()).toBe(413);
    expect((await crafted.json()).error.code).toBe('file_too_large');

    const app = await member.app();
    await app.openChannel(server.id, server.text.id);
    const input = app.page.locator('input[type=file]:not([accept])');
    const file = { name: 'grande.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(9 * MB, 1) };
    await input.setInputFiles(file);
    await expect(app.page.getByRole('alert').filter({ hasText: '"grande.bin" é grande demais' })).toBeVisible();
    await app.page.getByRole('button', { name: /Envie até 256 ?MB/ }).click();
    await expect(app.page.getByRole('dialog', { name: 'Envie arquivos de até 256MB' })).toBeVisible();
    await app.page.keyboard.press('Escape');

    const changed = app.waitForSocketEvent('my-turbo');
    await giveTurbo(users, member, admin);
    await changed;
    await input.setInputFiles(file);
    await app.send('com o Turbo');
    await expect(app.message('com o Turbo').getByTitle('grande.bin', { exact: true })).toBeVisible();
  });

  test('without Turbo, the share menu keeps 1080p60 and 1440p locked under Turbo', async ({ users }) => {
    const member = await users.create('member');
    const server = await createServer(member.api, 'E2E Turbo share');
    const app = await member.app();
    await app.openChannel(server.id, server.text.id);
    await app.joinVoice(server.voice.name);

    const settingsName = 'Configurações de compartilhamento de tela';
    await app.page.getByRole('button', { name: settingsName }).first().click();
    const menu = app.page.getByRole('menu', { name: settingsName });
    await expect(menu.getByRole('menuitemradio', { name: 'Tela (1080p, 30 fps)' })).toHaveAttribute('aria-checked', 'true');
    await expect(menu.getByRole('menuitemradio', { name: 'Tela (720p, 30 fps)' })).toBeVisible();
    await expect(menu.getByRole('menuitemradio', { name: 'Jogo (1440p, 60 fps)' })).toHaveCount(0);
    const locked = menu.getByRole('group', { name: 'Turbo' });
    await locked.getByRole('menuitem', { name: 'Jogo (1440p, 60 fps), disponível com o turbo' }).click();
    await expect(app.page.getByRole('dialog', { name: 'Transmita em 1440p a 60 fps' })).toBeVisible();
  });

  test('without Turbo, a server emoji is locked in a DM and the picker offers Turbo', async ({ users }) => {
    const alice = await users.create('alice');
    const bob = await users.create('bob');
    const server = await createServer(alice.api, 'E2E Turbo emojis');
    const uploaded = await alice.api.post(`/api/servers/${server.id}/emojis?name=e2e_moon`, { headers: { 'Content-Type': 'image/png' }, data: squarePng() });
    expect(uploaded.ok(), await uploaded.text()).toBe(true);
    await befriend(alice, bob);
    const a = await alice.app();

    // in its own server it goes as usual
    await a.openChannel(server.id, server.text.id);
    await a.page.getByRole('button', { name: 'Inserir emoji' }).click();
    await a.page.getByRole('gridcell', { name: ':e2e_moon:' }).first().click();
    await expect(a.composer().getByRole('img', { name: ':e2e_moon:' })).toBeVisible();
    await a.composer().press('Escape');

    await a.openDmWith(bob.username);
    await a.page.getByRole('button', { name: 'Inserir emoji' }).click();
    await a.page.getByRole('gridcell', { name: ':e2e_moon:, disponível com o turbo' }).first().click();
    await expect(a.page.getByRole('dialog', { name: 'Use emojis, figurinhas e sons de qualquer servidor' })).toBeVisible();
  });

  test('a friend sees the Turbo diamond beside the name in both profiles', async ({ users }) => {
    const member = await users.create('member');
    const friend = await users.create('friend');
    await befriend(member, friend);
    const server = await createServer(friend.api, 'E2E Turbo profile');
    await acceptInvite(member.api, await createInvite(friend.api, server.id));
    await giveTurbo(users, member);

    const app = await friend.app();
    await app.openChannel(server.id, server.text.id);
    const members = app.page.getByRole('complementary', { name: 'Membros' });
    await members.getByRole('button', { name: `Abrir perfil de ${member.username}`, exact: true }).click();
    const compactName = app.page.getByRole('heading', { name: new RegExp(member.username), level: 2 });
    await expect(compactName.getByRole('img', { name: 'Turbo', exact: true })).toBeVisible();

    await app.page.getByRole('button', { name: 'Ver perfil completo', exact: true }).click();
    const profile = app.page.getByRole('dialog', { name: `Perfil de ${member.username}` });
    const fullName = profile.getByRole('heading', { name: new RegExp(`^${member.username}`), level: 2 });
    await expect(fullName.getByRole('img', { name: 'Turbo', exact: true })).toBeVisible();
    await expect(profile.getByRole('list', { name: 'Insígnias', exact: true })).toHaveCount(0);

    const own = (await member.app()).page;
    await own.goto('/profile');
    await own.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).click();
    const editor = own.getByRole('dialog', { name: `Perfil de ${member.username}` });
    const diamond = editor.getByRole('img', { name: 'Turbo', exact: true });
    await expect(diamond).toHaveCSS('pointer-events', 'none');
    await expect(diamond).toHaveCSS('user-select', 'none');
    const box = (await diamond.boundingBox())!;
    await own.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(editor.getByRole('textbox', { name: 'Nome de exibição', exact: true })).not.toBeFocused();
  });
});
