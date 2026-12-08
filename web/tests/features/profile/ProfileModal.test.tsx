import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PublicUser } from '@/shared/types/protocol';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { MemoryRouter } from 'react-router';
import { ProfileModal } from '@/features/profile/ProfileModal';
import * as api from '@/shared/api/api';
import type { ProfileDetails } from '@/shared/api/api';
import { initialRoomState } from '@/state/roomReducer';
import { rememberProfilePreview } from '@/features/profile/profileCache';

// the relationship actions need the router and the friends provider — they
// have their own tests (tests/features/friends/ProfileActions.test.tsx)
vi.mock('@/features/friends/ProfileActions', () => ({
  ProfileActions: () => <div data-testid="actions" />,
}));
vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  fetchProfileDetails: vi.fn(),
  fetchUserProfile: vi.fn(),
}));
const mocked = vi.mocked(api);

function yesterdayAt1011(): string {
  const at = new Date();
  at.setDate(at.getDate() - 1);
  at.setHours(10, 11, 0, 0);
  return at.toISOString();
}

const NOTHING: ProfileDetails = {
  memberSince: '2023-05-04T12:00:00.000Z', friendsSince: null,
  mutualFriends: { items: [], total: 0 }, mutualServers: { items: [], total: 0 },
};
beforeEach(() => {
  mocked.fetchProfileDetails.mockReset().mockResolvedValue(NOTHING);
  mocked.fetchUserProfile.mockReset();
});

const user: PublicUser = {
  id: 'u1',
  username: 'marcus',
  displayName: 'Marcus',
  avatar: '/avatar-small.webp',
  avatarColor: 'blurple',
  banner: '/banner-small.webp',
  bio: '',
  profileLinks: [],
  role: 'user',
};

describe('ProfileModal', () => {
  it('shows Turbo beside the display name without exposing the administrator role', async () => {
    const admin = { ...user, id: 'admin-profile', role: 'admin' } as const;
    mocked.fetchProfileDetails.mockResolvedValue({
      ...NOTHING,
      turboUntil: '2099-01-15T12:00:00.000Z',
    });
    renderWithRoom(<MemoryRouter><ProfileModal userId={admin.id} onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>, {
      allUsers: new Map([[admin.id, admin]]),
    });

    const profile = within(screen.getByRole('dialog', { name: 'Perfil de Marcus' }));
    const name = profile.getByRole('heading', { name: /^Marcus/, level: 2 });
    expect(await within(name).findByRole('img', { name: 'Turbo' })).toBeVisible();
    expect(profile.queryByText('Admin', { exact: true })).not.toBeInTheDocument();
  });

  it('refreshes Turbo when the same profile is reopened after revocation', async () => {
    const member = { ...user, id: 'turbo-profile' };
    mocked.fetchProfileDetails.mockResolvedValueOnce({ ...NOTHING, turboUntil: '2099-01-15T12:00:00.000Z' });
    const userActions = userEvent.setup();
    function Harness() {
      const [userId, setUserId] = useState<string | null>(member.id);
      return (
        <MemoryRouter>
          <button type="button" onClick={() => setUserId(member.id)}>Abrir perfil</button>
          <ProfileModal userId={userId} onClose={() => setUserId(null)} onOpenProfile={setUserId} />
        </MemoryRouter>
      );
    }
    renderWithRoom(<Harness />, { allUsers: new Map([[member.id, member]]) });
    expect(await screen.findByRole('img', { name: 'Turbo' })).toBeVisible();
    await userActions.click(screen.getByRole('button', { name: 'Fechar' }));
    await userActions.click(screen.getByRole('button', { name: 'Abrir perfil' }));
    expect(await screen.findByRole('dialog', { name: 'Perfil de Marcus' })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('img', { name: 'Turbo' })).not.toBeInTheDocument());
    expect(mocked.fetchProfileDetails).toHaveBeenCalledTimes(2);
  });

  it('does not offer image previews from the avatar or banner', () => {
    renderWithRoom(<MemoryRouter><ProfileModal userId="u1" onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>, {
      allUsers: new Map([[user.id, user]]),
    });

    expect(screen.queryByRole('button', { name: 'Ver foto de perfil em tela cheia' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver banner em tela cheia' })).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="image-lightbox-frame"]')).toBeNull();
  });

  it('the card inside the modal has no border of its own (only the modal\'s) and the X stays legible over the banner', () => {
    renderWithRoom(<MemoryRouter><ProfileModal userId="u1" onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>, {
      allUsers: new Map([[user.id, user]]),
    });

    const content = document.querySelector('[data-slot="dialog-content"]')!;
    expect(content.querySelector('.border-strong')).toBeNull();
    const bordered = [...content.querySelectorAll('.rounded-xl.border')];
    expect(bordered).toEqual([]);
    expect(content.querySelector('[data-slot="dialog-close"]')!.className).toContain('bg-bg-control');
    expect(content.querySelector('[data-slot="dialog-close"]')!.className).toContain('border-border-control');
  });
});

describe('ProfileModal — since when and what you have in common', () => {
  const me = { ...initialRoomState, me: { ...initialRoomState.me, userId: 'me', displayName: 'Eu' } };
  const details: ProfileDetails = {
    memberSince: '2023-05-04T12:00:00.000Z',
    friendsSince: '2026-03-12T12:00:00.000Z',
    mutualFriends: { items: [{ id: 'f1', username: 'luis', displayName: 'Luis', avatar: '', avatarColor: 'green' }], total: 1 },
    mutualServers: { items: [{ id: 'g1', name: 'os xerecas', icon: '', memberCount: 5 }, { id: 'g2', name: 'trampo', icon: '', memberCount: 1 }], total: 2 },
  };

  function renderProfile(overrides: Parameters<typeof renderWithRoom>[1] = {}, props: Partial<Parameters<typeof ProfileModal>[0]> = {}) {
    const onClose = vi.fn(); const onOpenProfile = vi.fn();
    renderWithRoom(<MemoryRouter><ProfileModal userId="u1" onClose={onClose} onOpenProfile={onOpenProfile} {...props} /></MemoryRouter>, {
      state: me, allUsers: new Map([[user.id, user]]), onlineUserIds: new Set(['f1']), ...overrides,
    });
    return { onClose, onOpenProfile };
  }

  it('shows since when the account exists and since when you are friends', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    renderProfile();
    const memberSince = await screen.findByText('Membro desde');
    expect(memberSince).toHaveClass('text-caption');
    expect(screen.getByText('4 de mai. de 2023')).toHaveClass('text-label');
    expect(screen.getByText('Amigos desde')).toHaveClass('text-caption');
    expect(screen.getByText('12 de mar. de 2026')).toHaveClass('text-label');
  });

  it('titles the bio like the other fields, and leaves the title out without a bio', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    renderProfile({ allUsers: new Map([[user.id, { ...user, bio: 'hello there' }]]) });
    expect(screen.getByText('hello there')).toHaveClass('text-label');
    expect(screen.getByRole('heading', { name: 'Bio' })).toHaveClass('text-caption');
    await screen.findByText('Membro desde');
  });

  it('shows no bio title when the user has no bio', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    renderProfile();
    await screen.findByText('Membro desde');
    expect(screen.queryByRole('heading', { name: 'Bio' })).not.toBeInTheDocument();
  });

  it('leaves out "Friends since" when you are not friends', async () => {
    mocked.fetchProfileDetails.mockResolvedValue({ ...details, friendsSince: null });
    renderProfile();
    expect(await screen.findByText('Membro desde')).toBeInTheDocument();
    expect(screen.queryByText('Amigos desde')).not.toBeInTheDocument();
  });

  it('a friend in common opens their own profile', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    const { onOpenProfile } = renderProfile();
    const interaction = userEvent.setup();
    const friend = await screen.findByRole('button', { name: /Luis/ });
    expect(friend).toHaveTextContent('@luis · online');
    await interaction.click(friend);
    expect(onOpenProfile).toHaveBeenCalledWith('f1');
  });

  it('lists mutual servers and friends together, and a server opens it', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    const { onClose } = renderProfile();
    const interaction = userEvent.setup();
    const panel = await screen.findByRole('region', { name: 'Em comum' });
    await within(panel).findByRole('heading', { name: 'Servidores em comum' });
    expect(within(panel).getByRole('heading', { name: 'Servidores em comum' })).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { name: 'Amigos mútuos' })).toBeInTheDocument();
    expect(within(panel).getByText('5 membros')).toBeInTheDocument();
    expect(within(panel).getByText('1 membro')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Luis/ })).toBeInTheDocument();
    await interaction.click(within(panel).getByRole('button', { name: /os xerecas/ }));
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when there is nothing in common', async () => {
    renderProfile();
    expect(await screen.findByText('Nenhum servidor em comum.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum amigo mútuo.')).toBeInTheDocument();
  });

  it('never shows when the user was last online', async () => {
    renderProfile({ allUsers: new Map([[user.id, { ...user, lastSeenAt: yesterdayAt1011() }]]) });
    expect(await screen.findByText('Membro desde')).toBeInTheDocument();
    expect(screen.queryByText('Última vez online')).not.toBeInTheDocument();
    expect(screen.queryByText(/ontem às/)).not.toBeInTheDocument();
    expect(screen.queryByText('Status')).not.toBeInTheDocument();
  });

  it('has no Connections section for a profile without links', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    renderProfile();
    expect(await screen.findByText('Membro desde')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Conexões' })).not.toBeInTheDocument();
  });

  it('your own profile opens as the editor, with no action row', async () => {
    renderProfile({ state: { ...initialRoomState, me: { ...initialRoomState.me, userId: 'u1', name: 'marcus', displayName: 'Marcus' } } });
    expect(await screen.findByLabelText('Nome de exibição')).toBeInTheDocument();
    expect(screen.getByLabelText('Bio')).toBeInTheDocument();
    expect(screen.queryByTestId('actions')).not.toBeInTheDocument();
  });

  it("someone else's profile is read-only, with the actions below", async () => {
    renderProfile();
    expect(await screen.findByTestId('actions')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Marcus' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome de exibição')).not.toBeInTheDocument();
  });

  it("someone else's custom status shows as a bubble beside the avatar, with no owner buttons", async () => {
    renderProfile({
      onlineUserIds: new Set(['u1']),
      presenceByUser: new Map([['u1', { status: 'online', customStatus: { emoji: '🎮', text: 'jogando Elden Ring', expiresAt: null } }]]),
    });
    const text = await screen.findByText('jogando Elden Ring');
    expect(text.closest('[data-custom-status-bubble]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar status personalizado' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Definir status personalizado' })).not.toBeInTheDocument();
  });

  it('your own profile invites you to set a custom status, opening the editor', async () => {
    renderProfile({ state: { ...initialRoomState, me: { ...initialRoomState.me, userId: 'u1', name: 'marcus', displayName: 'Marcus' } } });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Definir status personalizado' }));
    expect(await screen.findByRole('dialog', { name: 'Status personalizado' })).toBeInTheDocument();
  });

  it('a failed load offers to try again', async () => {
    mocked.fetchProfileDetails.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(details);
    renderProfile();
    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    await userEvent.setup().click(retry);
    expect(await screen.findByRole('button', { name: /Luis/ })).toBeInTheDocument();
  });

  it('shows the selected profile when navigating to another profile from a mutual friend', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    function ProfileHarness() {
      const [userId, setUserId] = useState('u1');
      return <ProfileModal userId={userId} onClose={vi.fn()} onOpenProfile={setUserId} />;
    }
    const friend = { ...user, id: 'f1', username: 'luis', displayName: 'Luis' };
    renderWithRoom(<MemoryRouter><ProfileHarness /></MemoryRouter>, {
      state: me, allUsers: new Map([[user.id, user], [friend.id, friend]]),
    });
    const interaction = userEvent.setup();
    await interaction.click(await screen.findByRole('button', { name: /Luis/ }));
    expect(await screen.findByRole('heading', { name: 'Luis' })).toBeInTheDocument();
  });

  it('the side panel is always there: nothing hides it', async () => {
    mocked.fetchProfileDetails.mockResolvedValue(details);
    renderProfile();
    expect(await screen.findByRole('region', { name: 'Em comum' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /amigos e servidores em comum/ })).not.toBeInTheDocument();
  });
});

describe('ProfileModal — what is already known opens at once', () => {
  const stranger: PublicUser = { ...user, id: 'u9', username: 'nina', displayName: 'Nina', bio: 'Oi, sou a Nina' };
  const never = () => new Promise<never>(() => {});
  const renderStranger = () => renderWithRoom(<MemoryRouter><ProfileModal userId="u9" onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>);

  it('the first open of someone never seen holds the shape of the profile, then shows it', async () => {
    mocked.fetchUserProfile.mockResolvedValue({ user: stranger });
    renderStranger();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando perfil…');
    expect(await screen.findByRole('heading', { name: 'Nina' })).toBeInTheDocument();
    expect(screen.queryByText('Carregando perfil…')).not.toBeInTheDocument();
  });

  it('a profile seen before opens with no loading, and is read again behind it', async () => {
    mocked.fetchUserProfile.mockResolvedValue({ user: stranger });
    const first = renderStranger();
    expect(await screen.findByText('Oi, sou a Nina')).toBeInTheDocument();
    first.unmount();

    mocked.fetchUserProfile.mockImplementation(never);
    mocked.fetchProfileDetails.mockImplementation(never);
    renderStranger();
    expect(screen.getByRole('heading', { name: 'Nina' })).toBeInTheDocument();
    expect(screen.getByText('Oi, sou a Nina')).toBeInTheDocument();
    expect(screen.queryByText('Carregando perfil…')).not.toBeInTheDocument();
    expect(mocked.fetchUserProfile).toHaveBeenCalledTimes(2);
  });

  it('someone opened from a list row shows their name and avatar while the rest is read', async () => {
    let answer!: (value: { user: PublicUser }) => void;
    mocked.fetchUserProfile.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    rememberProfilePreview({ id: 'u9', username: 'nina', displayName: 'Nina', avatar: '', avatarColor: 'green' });
    renderStranger();
    expect(screen.getByRole('heading', { name: 'Nina' })).toBeInTheDocument();
    answer({ user: stranger });
    expect(await screen.findByText('Oi, sou a Nina')).toBeInTheDocument();
  });

  it('details seen before show at once on the next open', async () => {
    mocked.fetchProfileDetails.mockResolvedValue({ ...NOTHING, memberSince: '2023-05-04T12:00:00.000Z' });
    const first = renderWithRoom(<MemoryRouter><ProfileModal userId="u1" onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>, { allUsers: new Map([[user.id, user]]) });
    expect(await screen.findByText('Membro desde')).toBeInTheDocument();
    first.unmount();

    mocked.fetchProfileDetails.mockImplementation(never);
    renderWithRoom(<MemoryRouter><ProfileModal userId="u1" onClose={vi.fn()} onOpenProfile={vi.fn()} /></MemoryRouter>, { allUsers: new Map([[user.id, user]]) });
    expect(screen.getByText('Membro desde')).toBeInTheDocument();
  });
});

describe('ProfileModal — closing', () => {
  function Harness() {
    const [userId, setUserId] = useState<string | null>('u1');
    return <MemoryRouter><ProfileModal userId={userId} onClose={() => setUserId(null)} onOpenProfile={vi.fn()} /></MemoryRouter>;
  }

  it('keeps the profile it showed while it animates out, never a loading skeleton', async () => {
    // hold the exit animation open, as a browser would while it plays
    const getAnimations = vi.fn(() => [{ finished: new Promise<Animation>(() => {}) } as unknown as Animation]);
    Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: getAnimations });
    try {
      renderWithRoom(<Harness />, { allUsers: new Map([[user.id, user]]) });
      await userEvent.setup().click(screen.getByRole('button', { name: 'Fechar' }));

      expect(screen.queryByText('Carregando perfil…')).not.toBeInTheDocument();
      expect(document.querySelector('[data-slot="dialog-content"] [data-slot="skeleton"]')).toBeNull();
    } finally {
      delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
    }
  });
});
