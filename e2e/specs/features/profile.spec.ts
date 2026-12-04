import { test, expect } from '../../fixtures/test';
import type { Locator } from '@playwright/test';
import { befriend, createServer } from '../../fixtures/api';
import { gifInfo, threeFrameGif } from '../../fixtures/images';
import { giveTurbo } from '../../fixtures/turbo';

test.describe('profile', () => {
  test('profile controls and the status bubble stay opaque with a custom theme', async ({ users }) => {
    const alice = await users.create('alice');
    await giveTurbo(users, alice);
    const server = await createServer(alice.api, 'E2E profile controls');
    const app = await alice.app();
    const { page } = app;
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).click();
    const profile = page.getByRole('dialog', { name: `Perfil de ${alice.username}` });
    await profile.getByRole('button', { name: 'Adicionar tema' }).click();
    await page.getByRole('button', { name: 'Usar o tema Oceano' }).click();
    await profile.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(profile.getByText('Alterações salvas.')).toBeVisible();

    const expectOpaque = async (control: Locator) => {
      await expect.poll(() => control.evaluate((element) => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        context.fillStyle = 'transparent';
        context.fillStyle = getComputedStyle(element).backgroundColor;
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[3];
      })).toBe(255);
    };

    const bubble = profile.locator('[data-custom-status-bubble]');
    const invitation = bubble.getByRole('button', { name: 'Definir status personalizado' });
    await expectOpaque(invitation);
    for (const dot of await bubble.locator(':scope > [aria-hidden="true"]').all()) await expectOpaque(dot);

    await invitation.click();
    const status = page.getByRole('dialog', { name: 'Status personalizado' });
    await status.getByLabel('Texto').fill('Um bom dia');
    await status.getByRole('button', { name: 'Salvar' }).click();
    await expect(status).toBeHidden();
    await expectOpaque(bubble.locator('[data-custom-status]').filter({ hasText: 'Um bom dia' }));

    const close = profile.getByRole('button', { name: 'Fechar', exact: true });
    await expectOpaque(close);
    await close.click();
    await app.openChannel(server.id, server.text.id);
    const members = page.getByRole('complementary', { name: 'Membros' });
    await members.getByRole('button', { name: `Abrir perfil de ${alice.username}` }).click();
    const card = page.locator('[data-slot="popover-content"].profile-theme');
    await expectOpaque(card.locator('[data-custom-status]').filter({ hasText: 'Um bom dia' }));
    for (const name of ['Editar perfil', 'Ver perfil completo']) {
      const control = card.getByRole('button', { name });
      await expectOpaque(control);
      await control.hover();
      await expectOpaque(control);
    }
    await card.getByRole('button', { name: 'Ver perfil completo' }).click();
    await expectOpaque(close);
  });

  test('a display name and bio saved on the profile page reach a friend', async ({ users }) => {
    const alice = await users.create('alice');
    const bob = await users.create('bob');
    await befriend(alice, bob);
    const a = await alice.app();
    const b = await bob.app();
    await b.openDmWith(alice.username);

    await a.page.goto('/profile');
    // the user panel has an icon button with the same name; this one has the text
    await a.page.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).click();
    await a.page.getByLabel('Nome de exibição').fill('Alice Testes');
    await a.page.getByPlaceholder('Fale um pouco sobre você...').fill('bio escrita pelo teste');
    const bar = a.page.getByRole('region', { name: 'Salvar alterações do perfil' });
    await bar.getByRole('button', { name: 'Salvar' }).click();
    await expect(a.page.getByText('Alterações salvas.')).toBeVisible();

    // Bob still has the DM open: the new name reaches him without a reload
    await expect(b.page.getByText('Alice Testes').first()).toBeVisible();
    const profile = await (await bob.api.get(`/api/users/${alice.id}/profile`)).json() as { user?: { bio?: string }; bio?: string };
    expect(profile.user?.bio ?? profile.bio).toBe('bio escrita pelo teste');
  });

  test('a GIF picked as photo and as banner is cut on the server and stays animated', async ({ users }) => {
    const alice = await users.create('alice');
    const a = await alice.app();
    await a.page.goto('/profile');
    await a.page.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).click();

    const profile = async () => (await (await alice.api.get(`/api/users/${alice.id}/profile`)).json() as { user: { avatar: string; avatarPoster: string; banner: string } }).user;
    const stored = async (url: string) => gifInfo(Buffer.from(await (await alice.api.get(url)).body()));
    const pick = async (menu: string, dialog: string) => {
      await a.page.getByRole('button', { name: menu }).click();
      const chooser = a.page.waitForEvent('filechooser');
      await a.page.getByRole('menuitem', { name: 'Enviar do computador' }).click();
      await (await chooser).setFiles(threeFrameGif());
      const crop = a.page.getByRole('dialog', { name: dialog });
      await crop.getByRole('button', { name: 'Salvar' }).click();
      await expect(crop).toHaveCount(0);
    };

    await pick('Alterar foto de perfil', 'Recortar foto de perfil');
    await expect.poll(async () => (await profile()).avatar).toMatch(/^\/uploads\//);
    // the dialog opens on the centred square: 200px of the 300x200 picture
    expect(await stored((await profile()).avatar)).toEqual({ width: 200, height: 200, frames: 3 });
    expect((await profile()).avatarPoster).toMatch(/^\/uploads\//);

    await pick('Alterar banner', 'Recortar banner');
    await expect.poll(async () => (await profile()).banner).toMatch(/^\/uploads\//);
    // 16:9 across the whole width; the dialog rounds the height either way
    const banner = await stored((await profile()).banner);
    expect([banner.width, banner.frames]).toEqual([300, 3]);
    expect(banner.height).toBeGreaterThanOrEqual(168);
    expect(banner.height).toBeLessThanOrEqual(169);
  });

  test('a friend\'s profile shows the servers and friends in common', async ({ users }) => {
    const alice = await users.create('alice');
    const bob = await users.create('bob');
    const carol = await users.create('carol');
    await befriend(alice, bob);
    await befriend(alice, carol);
    await befriend(bob, carol);

    const a = await alice.app();
    await a.openDmWith(bob.username);
    await expect(a.page.getByText('1 amigo mútuo').first()).toBeVisible();
  });

  test('retired profile features are unavailable on the web and API', async ({ users }) => {
    const alice = await users.create('alice');
    const { page } = await alice.app();
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).click();
    const profile = page.getByRole('dialog', { name: `Perfil de ${alice.username}` });
    await expect(profile.getByLabel('Bio')).toBeVisible();
    await expect(profile.getByRole('tab', { name: /Mural|Atividade/ })).toHaveCount(0);
    await expect(profile.getByRole('button', { name: 'Adicionar conexão' })).toHaveCount(0);

    for (const path of ['/api/me/connections', `/api/users/${alice.id}/wall`, '/api/games/search?q=test']) {
      expect((await alice.api.get(path)).status()).toBe(404);
    }
  });
});

async function takesFingertip(control: Locator): Promise<boolean> {
  return control.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const onScreen = ([px, py]: number[]) => px! >= 0 && py! >= 0 && px! < innerWidth && py! < innerHeight;
    return [[x - 21, y], [x + 21, y], [x, y - 21], [x, y + 21]].filter(onScreen).every(([px, py]) => {
      const hit = document.elementFromPoint(px!, py!);
      return !!hit && (hit === element || element.contains(hit));
    });
  });
}

test.describe('profile on a phone', () => {
  test('the colour picker is sized for a finger and its hex field does not make iOS zoom', async ({ users }) => {
    const alice = await users.create('alice', { device: 'phone' });
    const a = await alice.app();
    await a.page.goto('/profile');
    await a.page.getByRole('button', { name: 'Meu perfil' }).filter({ hasText: 'Meu perfil' }).tap();
    await a.page.getByRole('button', { name: /^Cor do perfil: / }).tap();

    const hue = a.page.getByRole('slider', { name: 'Matiz' });
    // polled: the popover opens with a zoom, and a bar measured mid-animation is still scaled down
    await expect.poll(() => takesFingertip(hue)).toBe(true);
    for (const swatch of await a.page.getByRole('button', { name: /^Usar / }).all()) {
      expect((await swatch.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
    // iOS zooms the whole page into a field whose text is under 16px
    expect(await a.page.getByLabel('Código hexadecimal da cor').evaluate((input) => getComputedStyle(input).fontSize)).toBe('16px');

    await a.page.getByRole('button', { name: 'Usar Verde', exact: true }).tap();
    await expect(a.page.getByRole('button', { name: 'Cor do perfil: Verde', exact: true })).toBeVisible();
  });
});
