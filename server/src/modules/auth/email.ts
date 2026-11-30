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

const EXPIRES = 'O código expira em 30 minutos. Se você não solicitou isso, ignore este e-mail.';
const EMAIL_CHANGE: CodeCopy = {
  subject: 'Confirme seu novo e-mail no Overcord', title: 'Confirmação de e-mail',
  intro: () => 'Use este código para confirmar o novo e-mail da sua conta Overcord:', expires: EXPIRES,
};

const COPY: Record<AuthCodePurpose, CodeCopy> = {
  password_reset: {
    subject: 'Código para recuperar sua conta Overcord', title: 'Recuperação de conta',
    intro: () => 'Use este código para redefinir a senha da sua conta Overcord:', expires: EXPIRES,
  },
  email_change: EMAIL_CHANGE,
  admin_email_change: EMAIL_CHANGE,
  two_factor_setup: {
    subject: 'Ative a verificação em duas etapas no Overcord', title: 'Verificação em duas etapas',
    intro: () => 'Use este código para ativar a verificação em duas etapas da sua conta Overcord:', expires: EXPIRES,
  },
  login: {
    subject: 'Seu código de login no Overcord', title: 'Verificação em duas etapas',
    intro: (username) => `Alguém entrou com a senha da conta "${username}". Use este código para concluir o login:`,
    expires: 'O código expira em 10 minutos. Se não foi você, troque sua senha agora: quem tentou entrar sabe a senha atual.',
  },
  account_deletion: {
    subject: 'Confirme a exclusão da sua conta Overcord', title: 'Exclusão de conta',
    intro: (username) => `Use este código para confirmar a exclusão da conta "${username}":`, expires: EXPIRES,
  },
  email_change_current: {
    subject: 'Confirme a troca de e-mail da sua conta Overcord', title: 'Troca de e-mail',
    intro: (username) => `Alguém pediu para trocar o e-mail da conta "${username}". Use este código para confirmar que foi você. Se não foi, troque sua senha agora:`,
    expires: EXPIRES,
  },
  two_factor_disable: {
    subject: 'Confirme a desativação da verificação em duas etapas', title: 'Verificação em duas etapas',
    intro: (username) => `Use este código para desativar a verificação em duas etapas da conta "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  login_alert_disable: {
    subject: 'Confirme a desativação dos avisos de login', title: 'Avisos de login',
    intro: (username) => `Use este código para desativar os avisos de login da conta "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  data_export: {
    subject: 'Confirme o pedido de cópia dos seus dados', title: 'Cópia dos seus dados',
    intro: (username) => `Use este código para pedir uma cópia dos dados da conta "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  admin_role_change: {
    subject: 'Confirme a alteração de acesso administrativo', title: 'Alteração de acesso administrativo',
    intro: (username) => `Use este código no painel para confirmar a concessão ou remoção de acesso solicitada por "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  admin_backup: {
    subject: 'Confirme o download do backup completo', title: 'Backup completo da instância',
    intro: (username) => `Use este código no painel para confirmar o download do backup completo (banco de dados e arquivos) pedido por "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  admin_account_action: {
    subject: 'Confirme a ação sobre outro administrador', title: 'Ação sobre um administrador',
    intro: (username) => `Use este código no painel para confirmar a suspensão ou exclusão de outro administrador pedida por "${username}". Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
  authenticator_setup: {
    subject: 'Confirme o app autenticador da sua conta', title: 'App autenticador',
    intro: (username) => `Use este código para cadastrar um app autenticador na conta "${username}". Depois disso, o login pedirá o código do app em vez deste e-mail. Se não foi você, troque sua senha agora:`,
    expires: EXPIRES,
  },
};

// A login from a browser the account has not used lately, on an account without two-step login.
const NEW_BROWSER_LOGIN: CodeCopy = {
  subject: 'Confirme o login em um novo navegador', title: 'Login em um novo navegador',
  intro: (username) => `Alguém entrou com a senha da conta "${username}" em um navegador que ela não usava. Use este código para concluir o login:`,
  expires: COPY.login.expires,
};

// Every text that goes into an email's HTML is escaped: a username or an address is never markup.
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendAuthCodeEmail(
  { to, code, purpose, username, newBrowser }:
  { to: string; code: string; purpose: AuthCodePurpose; username: string; newBrowser?: { ip: string; userAgent: string } },
): Promise<void> {
  const copy = purpose === 'login' && newBrowser ? NEW_BROWSER_LOGIN : COPY[purpose];
  const { subject, title } = copy;
  const intro = copy.intro(username);
  // Always repeats username + account email — if the person forgot which of
  // the two they used (or has more than one account), the email itself gives the answer.
  // A new browser's code names that browser, so a stranger's attempt is recognized as one.
  const accountLine = purpose === 'password_reset'
    ? `Esse código é para a conta de usuário "${username}", associada a este e-mail (${to}).`
    : newBrowser ? signInDetails(newBrowser.ip, newBrowser.userAgent, new Date()).join(' · ') : '';
  const appLine = config.APP_URL ? `Você também pode acessar ${config.APP_URL}.` : '';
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
  if (device.automated) return 'Aplicativo ou script';
  if (device.browser && device.os) return `${device.browser} em ${device.os}`;
  return device.browser ?? (device.os ? `Desconhecido no ${device.os}` : 'Navegador desconhecido');
}

/** Which browser signed in, from where and when, as the security notices list them. */
function signInDetails(ip: string, userAgent: string, at: Date): string[] {
  return [`Navegador: ${deviceName(userAgent)}`, `Endereço IP: ${ip || '?'}`, `Horário: ${emailDate(at)}`];
}

/** Tells an account that a browser it has not used lately just signed in, with where to end that session. */
export async function sendLoginAlertEmail(
  { to, username, ip, userAgent, at }: { to: string; username: string; ip: string; userAgent: string; at: Date },
): Promise<void> {
  const subject = 'Novo login na sua conta Overcord';
  const title = 'Novo login na sua conta';
  const intro = `Um navegador que não usava sua conta "${username}" há um tempo acabou de entrar nela.`;
  const details = signInDetails(ip, userAgent, at);
  const action = 'Se não foi você, encerre essa sessão e troque sua senha em Configurações → Segurança:';
  const link = config.APP_URL ? `${config.APP_URL}/settings/security#sessions` : '';
  const optOut = 'Você pode desativar este aviso em Configurações → Segurança.';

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
  const subject = 'A senha da sua conta Overcord foi trocada';
  const title = 'Senha trocada';
  const intro = how === 'reset'
    ? `A senha da conta "${username}" foi redefinida com um código enviado para este e-mail. Todos os dispositivos foram desconectados.`
    : how === 'email_undo'
      ? `A troca de e-mail da conta "${username}" foi desfeita e a senha foi trocada pelo link enviado para este e-mail. Todos os dispositivos foram desconectados.`
      : `A senha da conta "${username}" foi trocada em Configurações → Segurança. Os outros dispositivos foram desconectados.`;
  const details = signInDetails(ip, userAgent, at);
  const action = 'Se não foi você, recupere a conta agora: na tela de entrada, use "Esqueceu sua senha?" para receber um código neste e-mail e criar uma nova senha.';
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
  return `${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(at)} UTC`;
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
  await deliverNotice(to, 'Sua conta Overcord será excluída', 'Exclusão de conta agendada', [
    `A conta "${username}" será excluída em ${emailDate(dueAt)}, com seu perfil, amizades e arquivos. Os servidores que você criou passam para o membro mais antigo.`,
    'Mudou de ideia? Entre na sua conta antes dessa data e a exclusão é cancelada. Se não foi você, entre agora e troque sua senha.',
  ], config.APP_URL);
}

/** Sent to the old address once an email change went through: that address is no longer the account's
 * second factor, so its owner must hear about it even when the change was not theirs. `undoLink` takes the
 * account back (emailChangeUndo.ts). */
export async function sendEmailChangedEmail(
  { to, username, newEmail, undoLink }: { to: string; username: string; newEmail: string; undoLink: string },
): Promise<void> {
  await deliverNotice(to, 'O e-mail da sua conta Overcord foi trocado', 'E-mail trocado', [
    `O e-mail da conta "${username}" agora é ${newEmail}. Este endereço não recebe mais códigos nem avisos dela. Se não foi você, abra o link abaixo em até 7 dias para voltar a este e-mail, criar uma nova senha e desconectar todos os dispositivos:`,
    'Se foi você, ignore este e-mail.',
  ], undoLink);
}

export async function sendAccountDeletedEmail({ to, username }: { to: string; username: string }): Promise<void> {
  await deliverNotice(to, 'Sua conta Overcord foi excluída', 'Conta excluída', [
    `A conta "${username}" foi excluída, como você pediu. Este é o último e-mail que enviamos para ela.`,
  ]);
}

export async function sendDataExportReadyEmail(
  { to, username, link, expiresAt }: { to: string; username: string; link: string; expiresAt: Date },
): Promise<void> {
  await deliverNotice(to, 'Seus dados do Overcord estão prontos', 'Cópia dos seus dados', [
    `A cópia dos dados da conta "${username}" que você pediu está pronta. Baixe-a com a conta conectada:`,
    `O link vale até ${emailDate(expiresAt)}. Depois disso, peça uma nova cópia em Configurações → Dados e privacidade.`,
  ], link);
}

/** The email a sign-up waits for (pendingRegistrations.ts): a code to type where the person signed up and a
 * link that works from any browser. A resend carries a new code and the same link. */
export async function sendRegistrationConfirmationEmail(
  { to, username, code, link }: { to: string; username: string; code: string; link: string },
): Promise<void> {
  const subject = 'Confirme seu e-mail para criar sua conta no Overcord';
  const title = 'Confirme seu e-mail';
  const intro = `Falta pouco para criar a conta "${username}". Abra o link abaixo ou digite este código na tela de cadastro:`;
  const expires = 'O código e o link valem por 24 horas. Se expirarem, peça um novo e-mail na tela de cadastro. Se você não pediu uma conta no Overcord, ignore este e-mail: nenhuma conta é criada sem a confirmação.';

  await deliverEmail({
    to,
    subject,
    text: `${title}\n\n${intro}\n\n${code}\n\n${link}\n\n${expires}`,
    html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(intro)}</p><p style="font-size:32px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p><p><a href="${escapeHtml(link)}">Confirmar e-mail</a></p><p style="color:#666">${escapeHtml(link)}</p><p>${escapeHtml(expires)}</p>`,
  });
}
