import { ApiError } from './transport';

/** What a stable API code means, in our words. */
const ERROR_TEXT: Partial<Record<string, string>> = {
  invalid_credentials: 'Usuário ou senha inválidos.',
  account_unavailable: 'Esta conta está indisponível. Fale com a administração.',
  account_deleted: 'Esta conta foi excluída a pedido do titular.',
  export_expired: 'Este link expirou. Peça uma nova cópia em Configurações → Dados e privacidade.',
  last_admin: 'Você é o único administrador. Torne outra pessoa administradora antes de excluir sua conta.',
  registration_closed: 'Registro fechado.',
  invalid_code: 'Código inválido.',
  code_expired: 'Código expirado. Solicite um novo código.',
  too_many_attempts: 'Limite de tentativas atingido. Solicite um novo código.',
  invalid_email: 'Informe um e-mail válido.',
  weak_password: 'A senha não atende aos requisitos mínimos.',
  breached_password: 'Essa senha apareceu em vazamentos de dados de outros sites. Escolha uma senha diferente.',
  undo_link_invalid: 'Este link expirou ou já foi usado. Para recuperar a conta, use "Esqueceu sua senha?" na tela de entrada.',
  password_mismatch: 'As senhas não coincidem.',
  username_taken: 'Esse nome de usuário ou e-mail já está em uso.',
  email_taken: 'Esse e-mail já está em uso.',
  forbidden: 'Você não tem permissão para fazer isso.',
  not_found: 'Não foi possível encontrar o item.',
  rate_limited: 'Muitas solicitações. Tente novamente mais tarde.',
  relationship_required: 'Você não pode enviar mensagens para esta pessoa.',
  reason_required: 'Informe um motivo.',
  internal_error: 'Não foi possível concluir a operação. Tente de novo.',
  server_full: 'Este servidor está cheio.',
  banned: 'Você foi banido desse servidor.',
  invalid_invite: 'Esse convite é inválido ou expirou.',
  hierarchy: 'Isso está acima do seu cargo.',
  admin_authenticator_required: 'Ative o app autenticador em Configurações → Segurança no Overcord.',
  admin_email_required: 'Peça a um operador para remover seu acesso administrativo antes de adicionar um e-mail.',
  invalid_password: 'Senha incorreta.',
  login_expired: 'O login expirou. Entre com sua senha de novo.',
  email_required: 'Adicione um e-mail à conta antes de ativar a verificação em duas etapas.',
  email_not_configured: 'O envio de e-mails não está configurado neste servidor.',
  email_unavailable: 'Não foi possível enviar o código agora. Tente novamente mais tarde.',
};

/** Turns a stable API code into our copy, keeping the server's text when it carries a quota, a retry
 * or another dynamic detail, and `fallback` when there is nothing better. */
export function describeApiError(error: unknown, fallback = 'Erro inesperado.'): string {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === 'quota_exceeded' || error.retryAfter) return error.message || fallback;
  return ERROR_TEXT[error.code] ?? (error.message || fallback);
}
