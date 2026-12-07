import { currentRequestLocale, type Locale, withRequestLocale } from '../../lib/localization.js';
import { emailText } from './emailText.js';
import { config } from '../../config/env.js';
import type { AuthCodePurpose } from './codes.js';
import { describeUserAgent } from './describeUserAgent.js';

class EmailDeliveryError extends Error {
  code = 'email_delivery_failed';
  statusCode = 503;
}

/** Whether codes can be emailed at all. Two-step login cannot be turned on without it. */
export function isEmailDeliveryConfigured(): boolean {
  return Boolean(config.RESEND_API_KEY && config.RESEND_FROM_EMAIL);
}

interface CodeCopy { subject: string; title: string; intro: (username: string) => string; expires: string }

function getCodeCopy(purpose: AuthCodePurpose, newBrowser: boolean): CodeCopy {
  const EXPIRES = emailText('expires30');
  const EMAIL_CHANGE: CodeCopy = {
    subject: emailText('confirmNewEmailSubject'), title: emailText('confirmEmailTitle'),
    intro: () => emailText('confirmNewEmailIntro'), expires: EXPIRES,
  };

  const COPY: Record<AuthCodePurpose, CodeCopy> = {
    password_reset: {
      subject: emailText('recoverAccountSubject'), title: emailText('recoverAccountTitle'),
      intro: () => emailText('recoverAccountIntro'), expires: EXPIRES,
    },
    email_change: EMAIL_CHANGE,
    admin_email_change: EMAIL_CHANGE,
    two_factor_setup: {
      subject: emailText('enableTwoStepSubject'), title: emailText('twoStepTitle'),
      intro: () => emailText('enableTwoStepIntro'), expires: EXPIRES,
    },
    login: {
      subject: emailText('loginSubject'), title: emailText('twoStepTitle'),
      intro: (username) => emailText('loginIntro', username),
      expires: emailText('expires10'),
    },
    account_deletion: {
      subject: emailText('confirmDeletionSubject'), title: emailText('confirmDeletionTitle'),
      intro: (username) => emailText('confirmDeletionIntro', username), expires: EXPIRES,
    },
    email_change_current: {
      subject: emailText('emailChangeSubject'), title: emailText('emailChangeTitle'),
      intro: (username) => emailText('emailChangeIntro', username),
      expires: EXPIRES,
    },
    two_factor_disable: {
      subject: emailText('disableTwoStepSubject'), title: emailText('twoStepTitle'),
      intro: (username) => emailText('disableTwoStepIntro', username),
      expires: EXPIRES,
    },
    login_alert_disable: {
      subject: emailText('disableLoginAlertsSubject'), title: emailText('loginAlertsTitle'),
      intro: (username) => emailText('disableLoginAlertsIntro', username),
      expires: EXPIRES,
    },
    data_export: {
      subject: emailText('requestExportSubject'), title: emailText('exportTitle'),
      intro: (username) => emailText('requestExportIntro', username),
      expires: EXPIRES,
    },
    admin_role_change: {
      subject: emailText('adminAccessSubject'), title: emailText('adminAccessTitle'),
      intro: (username) => emailText('adminAccessIntro', username),
      expires: EXPIRES,
    },
    admin_backup: {
      subject: emailText('backupSubject'), title: emailText('backupTitle'),
      intro: (username) => emailText('backupIntro', username),
      expires: EXPIRES,
    },
    admin_account_action: {
      subject: emailText('adminActionSubject'), title: emailText('adminActionTitle'),
      intro: (username) => emailText('adminActionIntro', username),
      expires: EXPIRES,
    },
    authenticator_setup: {
      subject: emailText('authenticatorSubject'), title: emailText('authenticatorTitle'),
      intro: (username) => emailText('authenticatorIntro', username),
      expires: EXPIRES,
    },
  };

  // A login from a browser the account has not used lately, on an account without two-step login.
  const NEW_BROWSER_LOGIN: CodeCopy = {
    subject: emailText('newBrowserSubject'), title: emailText('newBrowserTitle'),
    intro: (username) => emailText('newBrowserIntro', username),
    expires: COPY.login.expires,
  };
  return purpose === 'login' && newBrowser ? NEW_BROWSER_LOGIN : COPY[purpose];
}

// Every text that goes into an email's HTML is escaped: a username or an address is never markup.
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendAuthCodeEmail(
  { to, code, purpose, username, newBrowser }:
  { to: string; code: string; purpose: AuthCodePurpose; username: string; newBrowser?: { ip: string; userAgent: string } },
): Promise<void> {
  const copy = getCodeCopy(purpose, Boolean(newBrowser));
  const { subject, title } = copy;
  const intro = copy.intro(username);
  // Always repeats username + account email — if the person forgot which of
  // the two they used (or has more than one account), the email itself gives the answer.
  // A new browser's code names that browser, so a stranger's attempt is recognized as one.
  const accountLine = purpose === 'password_reset'
    ? emailText('accountLine', username, to)
    : newBrowser ? signInDetails(newBrowser.ip, newBrowser.userAgent, new Date()).join(' · ') : '';
  const appLine = config.APP_URL ? emailText('appLink', config.APP_URL) : '';
  const { expires } = copy;

  await deliverEmail({
    to,
    subject,
    text: `${title}\n\n${intro}\n\n${code}\n\n${accountLine}\n\n${expires}\n${appLine}`,
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><p style="font-size:32px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p>${accountLine ? `<p style="color:#666">${escapeHtml(accountLine)}</p>` : ''}<p>${escapeHtml(expires)}</p>${appLine ? `<p>${escapeHtml(appLine)}</p>` : ''}`,
  });
}

/** One message through Resend. Callers decide whether a failure matters: a code request fails with it,
 * a login alert only logs it. */
async function deliverEmail({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }): Promise<void> {
  if (!isEmailDeliveryConfigured()) {
    throw Object.assign(new EmailDeliveryError('E-mail transacional não configurado.'), { code: 'email_not_configured' });
  }
  const response = await fetch(`${config.RESEND_API_URL}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: config.RESEND_FROM_EMAIL, to: [to], subject, text, html }),
  });

  if (!response.ok) {
    const details = await response.text().catch(() => '');
    throw new EmailDeliveryError(`Resend recusou o envio (${response.status}): ${details.slice(0, 200)}`);
  }
}

/** The browser and system of a user agent, named like the session list does. */
function deviceName(userAgent: string): string {
  const device = describeUserAgent(userAgent);
  if (device.automated) return emailText('automated');
  if (device.browser && device.os) return emailText('browserOnOs', device.browser, device.os);
  return device.browser ?? (device.os ? emailText('unknownOnOs', device.os) : emailText('unknownBrowser'));
}

/** Which browser signed in, from where and when, as the security notices list them. */
function signInDetails(ip: string, userAgent: string, at: Date): string[] {
  return [emailText('browserLine', deviceName(userAgent)), emailText('ipLine', ip || '?'), emailText('timeLine', emailDate(at))];
}

/** Tells an account that a browser it has not used lately just signed in, with where to end that session. */
export async function sendLoginAlertEmail(
  { to, username, ip, userAgent, at }: { to: string; username: string; ip: string; userAgent: string; at: Date },
): Promise<void> {
  const subject = emailText('loginAlertSubject');
  const title = emailText('loginAlertTitle');
  const intro = emailText('loginAlertIntro', username);
  const details = signInDetails(ip, userAgent, at);
  const action = emailText('loginAlertAction');
  const link = config.APP_URL ? `${config.APP_URL}/settings/security#sessions` : '';
  const optOut = emailText('loginAlertOptOut');

  await deliverEmail({
    to,
    subject,
    text: `${title}\n\n${intro}\n\n${details.join('\n')}\n\n${action}\n${link}\n\n${optOut}`,
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><ul>${details.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul><p>${escapeHtml(action)}</p>${link ? `<p><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>` : ''}<p style="color:#666">${escapeHtml(optOut)}</p>`,
  });
}

/** Tells an account its password was changed (`change`, from settings) or reset (`reset`, by an emailed code),
 * by which browser and when. The other sessions were just ended, which on its own reads like an ordinary
 * expiry: this is what tells the owner their account may have been taken, and that recovery takes it back. */
export async function sendPasswordChangedEmail(
  { to, username, how, ip, userAgent, at }:
  { to: string; username: string; how: 'change' | 'reset' | 'email_undo'; ip: string; userAgent: string; at: Date },
): Promise<void> {
  const subject = emailText('passwordChangedSubject');
  const title = emailText('passwordChangedTitle');
  const intro = how === 'reset'
    ? emailText('passwordResetIntro', username)
    : how === 'email_undo'
      ? emailText('passwordAfterEmailUndoIntro', username)
      : emailText('passwordChangedIntro', username);
  const details = signInDetails(ip, userAgent, at);
  const action = emailText('passwordChangedAction');
  const link = config.APP_URL;

  await deliverEmail({
    to,
    subject,
    text: `${title}\n\n${intro}\n\n${details.join('\n')}\n\n${action}${link ? `\n${link}` : ''}`,
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><ul>${details.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul><p>${escapeHtml(action)}</p>${link ? `<p><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>` : ''}`,
  });
}

/** A date for an email, in UTC with its name spelled out: the server does not know the reader's time zone. */
function emailDate(at: Date): string {
  return `${new Intl.DateTimeFormat(currentRequestLocale(), { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(at)} UTC`;
}

/** A plain notice: a title, its paragraphs and an optional link, the same in text and HTML. */
async function deliverNotice(to: string, subject: string, title: string, paragraphs: string[], link = ''): Promise<void> {
  const [first = '', ...rest] = paragraphs;
  await deliverEmail({
    to,
    subject,
    text: [title, first, link, ...rest].filter(Boolean).join('\n\n'),
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(first)}</p>${link ? `<p><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>` : ''}${rest.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}`,
  });
}

export async function sendAccountDeletionScheduledEmail(
  { to, username, dueAt }: { to: string; username: string; dueAt: Date },
): Promise<void> {
  await deliverNotice(to, emailText('deletionScheduledSubject'), emailText('deletionScheduledTitle'), [
    emailText('deletionScheduledIntro', username, emailDate(dueAt)),
    emailText('deletionScheduledAction'),
  ], config.APP_URL);
}

/** Sent to the old address once an email change went through: that address is no longer the account's
 * second factor, so its owner must hear about it even when the change was not theirs. `undoLink` takes the
 * account back (emailChangeUndo.ts). */
export async function sendEmailChangedEmail(
  { to, username, newEmail, undoLink }: { to: string; username: string; newEmail: string; undoLink: string },
): Promise<void> {
  await deliverNotice(to, emailText('emailChangedSubject'), emailText('emailChangedTitle'), [
    emailText('emailChangedIntro', username, newEmail),
    emailText('emailChangedAction'),
  ], undoLink);
}

export async function sendAccountDeletedEmail({ to, username, locale = currentRequestLocale() }: { to: string; username: string; locale?: Locale }): Promise<void> {
  await withRequestLocale(locale, () => deliverNotice(to, emailText('accountDeletedSubject'), emailText('accountDeletedTitle'), [
    emailText('accountDeletedIntro', username),
  ]));
}

export async function sendDataExportReadyEmail(
  { to, username, link, expiresAt, locale = currentRequestLocale() }: { to: string; username: string; link: string; expiresAt: Date; locale?: Locale },
): Promise<void> {
  await withRequestLocale(locale, () => deliverNotice(to, emailText('exportReadySubject'), emailText('exportTitle'), [
    emailText('exportReadyIntro', username),
    emailText('exportReadyExpiry', emailDate(expiresAt)),
  ], link));
}

/** The email a sign-up waits for (pendingRegistrations.ts): a code to type where the person signed up and a
 * link that works from any browser. A resend carries a new code and the same link. */
export async function sendRegistrationConfirmationEmail(
  { to, username, code, link }: { to: string; username: string; code: string; link: string },
): Promise<void> {
  const subject = emailText('registrationSubject');
  const title = emailText('registrationTitle');
  const intro = emailText('registrationIntro', username);
  const expires = emailText('registrationExpiry');

  await deliverEmail({
    to,
    subject,
    text: `${title}\n\n${intro}\n\n${code}\n\n${link}\n\n${expires}`,
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><p style="font-size:32px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p><p><a href="${escapeHtml(link)}">${escapeHtml(emailText('registrationLink'))}</a></p><p style="color:#666">${escapeHtml(link)}</p><p>${escapeHtml(expires)}</p>`,
  });
}
