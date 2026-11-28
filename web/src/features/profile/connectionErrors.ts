import { ApiError } from '@/shared/api/api';

/** What to tell someone whose connection could not be saved, wherever they tried to connect it. */
export function describeConnectionError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invalid_connection': return 'Informe uma URL http/https válida ou um nome de usuário válido para o serviço.';
      case 'connection_exists': return 'Esta conexão já foi adicionada.';
      case 'quota_exceeded': return 'Você pode adicionar até oito conexões.';
      case 'steam_profile_private': return 'Deixe o perfil Steam e os detalhes de jogos públicos e tente novamente.';
      case 'connection_profile_missing': return 'Perfil não encontrado. Confira o nome ou a URL do perfil e tente novamente.';
      case 'connection_provider_unavailable': return 'O serviço está indisponível no momento. Tente novamente mais tarde.';
      case 'connection_not_found': return 'Esta conexão já foi removida.';
      case 'rate_limited': return 'Aguarde um pouco antes de tentar novamente.';
    }
  }
  return 'Não foi possível salvar a conexão. Tente novamente.';
}
