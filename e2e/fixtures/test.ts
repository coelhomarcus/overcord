import { test as base, expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { BASE_URL, emailCount, registrationCode, waitForEmailCode } from '../stack/stack';
import { AppPage } from './app';

export interface User {
  id: string;
  username: string;
  password: string;
  context: BrowserContext;
  api: APIRequestContext;
  /** the user's first tab, opened on demand */
  page(): Promise<Page>;
  /** the same tab, wrapped with the app helpers */
  app(): Promise<AppPage>;
  /** another tab of the same account (its own socket, like a second window) */
  newTab(path?: string): Promise<AppPage>;
}

/** `phone`: the context is a touch phone (390x844, touch, mobile), so `(hover: none)` and
 * `(pointer: coarse)` match and the app shows its compact layout. */
interface DeviceOptions { device?: 'desktop' | 'phone'; language?: 'en' | 'pt-BR' }

export function preferPortuguese(context: BrowserContext) {
  return context.addInitScript(() => {
    if (localStorage.getItem('overcord.language') === null) localStorage.setItem('overcord.language', 'pt-BR');
  });
}

export interface Users {
  /** A fresh account in its own browser context (own cookies, own storage),
   * registered through the real sign-up route. */
  create(prefix?: string, options?: DeviceOptions): Promise<User>;
  /** A context for an account that already exists, logged in through the real form. */
  login(username: string, password: string): Promise<User>;
}

async function newContext(browser: Browser, { device = 'desktop', language = 'pt-BR' }: DeviceOptions = {}): Promise<BrowserContext> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    locale: 'pt-BR',
    permissions: ['microphone', 'camera'],
    ...(device === 'phone'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
      : { viewport: { width: 1280, height: 800 } }),
  });
  // Existing scenarios assert the Portuguese UI. English scenarios start with fresh storage.
  if (language === 'pt-BR') await preferPortuguese(context);
  return context;
}

function wrap(id: string, username: string, password: string, context: BrowserContext): User {
  // The helpers listen to the page's socket and console, so they are attached
  // before the first navigation: the app connects as soon as it loads.
  let first: AppPage | null = null;
  const open = async (path: string) => {
    const app = new AppPage(await context.newPage());
    await app.page.goto(path);
    return app;
  };
  const app = async () => {
    first ??= await open('/');
    return first;
  };
  return {
    id, username, password, context, api: context.request,
    page: async (): Promise<Page> => (await app()).page,
    app,
    newTab: open,
  };
}

/** Chrome's console line for a blocked (or, in Report-Only, reported) load or script. */
const CSP_VIOLATION = /Content Security Policy/i;

export const test = base.extend<{ users: Users }>({
  users: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];
    // every flow the suite drives must work under the app's real policy
    const cspViolations: string[] = [];
    const track = (context: BrowserContext) => {
      contexts.push(context);
      context.on('console', (message) => { if (CSP_VIOLATION.test(message.text())) cspViolations.push(message.text()); });
    };
    await use({
      async create(prefix = 'u', options) {
        const context = await newContext(browser, options);
        track(context);
        const username = `${prefix.slice(0, 8)}${randomBytes(4).toString('hex')}`;
        const password = randomBytes(12).toString('hex');
        const email = `${username}@example.test`;
        const response = await context.request.post('/api/auth/register', {
          data: { username, email, password, confirmPassword: password, code: registrationCode() },
        });
        if (!response.ok()) throw new Error(`register ${username}: HTTP ${response.status()} ${await response.text()}`);
        let body = await response.json() as { user?: { id: string }; confirmation?: unknown };
        // with email confirmation on, the account exists once the emailed code comes back (a version from before
        // that step, or one with it off, answers with the account right away)
        if (body.confirmation) {
          const confirmed = await context.request.post('/api/auth/register/confirm', { data: { code: await waitForEmailCode(email, 0) } });
          if (!confirmed.ok()) throw new Error(`confirm ${username}: HTTP ${confirmed.status()} ${await confirmed.text()}`);
          body = await confirmed.json() as typeof body;
        }
        if (!body.user) throw new Error(`register ${username}: no account`);
        return wrap(body.user.id, username, password, context);
      },
      async login(username, password) {
        const context = await newContext(browser);
        track(context);
        // a fresh context is a new browser: the account's emailed code confirms it (a version from before
        // that step answers with the session right away)
        const email = `${username}@example.test`;
        const seen = await emailCount(email);
        let response = await context.request.post('/api/auth/login', { data: { username, password } });
        if (!response.ok()) throw new Error(`login ${username}: HTTP ${response.status()} ${await response.text()}`);
        let body = await response.json() as { user?: { id: string }; twoFactor?: { challenge: string; reason?: string } };
        if (body.twoFactor?.reason === 'new_browser') {
          response = await context.request.post('/api/auth/login/verify', { data: { challenge: body.twoFactor.challenge, code: await waitForEmailCode(email, seen) } });
          if (!response.ok()) throw new Error(`login code ${username}: HTTP ${response.status()} ${await response.text()}`);
          body = await response.json() as typeof body;
        }
        if (!body.user) throw new Error(`login ${username}: no session`);
        return wrap(body.user.id, username, password, context);
      },
    });
    for (const context of contexts) await context.close().catch(() => {});
    expect(cspViolations, 'Content-Security-Policy violations in the browser console').toEqual([]);
  },
});

export { expect };
