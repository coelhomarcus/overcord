import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { ApiError } from '@/shared/api/api';

const api = vi.hoisted(() => ({ fetchMe: vi.fn(), fetchSignupStatus: vi.fn(), register: vi.fn(), confirmSignup: vi.fn() }));
vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  fetchMe: (...args: unknown[]) => api.fetchMe(...args),
  fetchSignupStatus: (...args: unknown[]) => api.fetchSignupStatus(...args),
  register: (...args: unknown[]) => api.register(...args),
  confirmSignup: (...args: unknown[]) => api.confirmSignup(...args),
}));

const USER = { id: 'u1', username: 'ana', email: 'ana@example.com', displayName: '', avatar: '', avatarColor: 'blurple', banner: '', bio: '', profileLinks: [], role: 'user' as const };
const ANON = new ApiError(401, 'unauthenticated', 'Não autenticado.');

let auth: ReturnType<typeof useAuth>;
function Probe() {
  auth = useAuth();
  return null;
}

async function mount() {
  render(<AuthProvider><Probe /></AuthProvider>);
  await waitFor(() => expect(auth.status).toBe('anon'));
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
  api.fetchMe.mockRejectedValue(ANON);
});

describe('AuthProvider sign-up', () => {
  it('stays signed out while the sign-up waits for its email, and signs in with the code', async () => {
    await mount();
    const pending = { email: 'ana@example.com', username: 'ana', expired: false, emailSent: true };
    api.register.mockResolvedValue({ confirmation: pending });
    let result: unknown;
    await act(async () => { result = await auth.register({ username: 'ana', displayName: '', email: 'ana@example.com', password: 'long password', code: 'x' }); });
    expect(result).toEqual(pending);
    expect(auth.status).toBe('anon');

    api.confirmSignup.mockResolvedValue({ user: USER });
    await act(async () => { await auth.confirmSignupCode('123456'); });
    expect(api.confirmSignup).toHaveBeenCalledWith({ code: '123456' });
    expect(auth.status).toBe('authed');
    expect(auth.user?.username).toBe('ana');
  });

  it('signs in at once when the server creates the account without waiting', async () => {
    await mount();
    api.register.mockResolvedValue({ user: USER });
    await act(async () => { expect(await auth.register({ username: 'ana', displayName: '', email: 'a@b.co', password: 'long password', code: 'x' })).toBeNull(); });
    expect(auth.status).toBe('authed');
  });

  it('a check finds the account confirmed elsewhere, the attempt still waiting, or nothing', async () => {
    await mount();
    api.fetchSignupStatus.mockResolvedValueOnce({ confirmation: { email: 'a***@example.com', username: 'ana', expired: true } });
    await act(async () => { expect(await auth.checkSignup()).toEqual({ email: 'a***@example.com', username: 'ana', expired: true }); });

    api.fetchSignupStatus.mockResolvedValueOnce({ confirmation: null });
    await act(async () => { expect(await auth.checkSignup()).toBeNull(); });
    expect(auth.status).toBe('anon');

    api.fetchSignupStatus.mockResolvedValueOnce({ user: USER });
    await act(async () => { expect(await auth.checkSignup()).toBe('signedIn'); });
    expect(auth.status).toBe('authed');
  });

  it('takes the session another tab of this browser opened when the sign-up is gone', async () => {
    await mount();
    api.fetchSignupStatus.mockResolvedValue({ confirmation: null });
    api.fetchMe.mockResolvedValue({ user: USER, preferences: null });
    await act(async () => { expect(await auth.checkSignup()).toBe('signedIn'); });
    expect(auth.user?.id).toBe('u1');
  });
});
