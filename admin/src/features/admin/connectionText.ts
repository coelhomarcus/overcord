import type { ConnectionProvider } from './adminApi';

// What the panel calls the connected services, their sync states and the errors a sync stores
// (server/src/integrations/connectionHttp.ts, ConnectionFetchError codes).

export const PROVIDER_NAME: Record<ConnectionProvider, string> = {
  steam: 'Steam', twitch: 'Twitch', github: 'GitHub', myanimelist: 'MyAnimeList', url: 'Links',
};

/** The services `external_api_usage` counts, including those that are not connections. */
export const SERVICE_NAME: Record<string, string> = {
  steam: 'Steam', twitch: 'Twitch', github: 'GitHub', myanimelist: 'MyAnimeList', igdb: 'IGDB', steamgriddb: 'SteamGridDB', other: 'Outros',
};

const SYNC_ERROR_TEXT: Record<string, string> = {
  not_found: 'Perfil não encontrado no serviço',
  private: 'Perfil ou dados privados',
  rate_limited: 'Limite de requisições do serviço',
  unavailable: 'Serviço indisponível ou fora do ar',
  invalid_response: 'Resposta inválida do serviço',
  unauthorized: 'Credenciais do servidor recusadas',
};

export const syncErrorText = (code: string | null | undefined) => (code ? SYNC_ERROR_TEXT[code] ?? code : '');

export const CONNECTION_STATUS_TEXT: Record<'ready' | 'pending' | 'error', string> = {
  ready: 'Sincronizada', pending: 'Aguardando a primeira sincronização', error: 'Falhou',
};
