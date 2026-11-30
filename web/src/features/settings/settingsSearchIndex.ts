import type { SettingsTab } from '@/shared/lib/routes';

export interface SearchEntry {
  categoryId: SettingsTab;
  /** Matches a `<SettingsSection id="...">` — the destination becomes
   * `/settings/:categoryId#:sectionId`. Without one the result opens the
   * tab at its top: Connections is a single page, and Activity is the whole tab. */
  sectionId?: string;
  title: string;
  /** comma separated, matched along with the title and the category */
  keywords: string;
}

// One entry per SettingsSection that exists today (grep '<SettingsSection id='
// across features/settings/*.tsx to keep this honest) — curated, not
// generated, since the sections live scattered across several files.
export const SETTINGS_SEARCH_INDEX: SearchEntry[] = [
  { categoryId: 'account', sectionId: 'account-info', title: 'Informações da conta', keywords: 'nome de usuário, username, trocar nome de usuário, nome de exibição, admin, conta' },
  { categoryId: 'account', sectionId: 'account-info', title: 'E-mail', keywords: 'email, trocar e-mail, confirmar e-mail, código' },
  { categoryId: 'account', sectionId: 'session', title: 'Sessão', keywords: 'sair, logout, encerrar sessão' },
  { categoryId: 'account', sectionId: 'delete-account', title: 'Excluir conta', keywords: 'excluir conta, apagar conta, deletar, encerrar conta, lgpd, remover meus dados' },
  { categoryId: 'security', sectionId: 'password', title: 'Senha', keywords: 'senha, trocar senha, alterar senha, password' },
  { categoryId: 'security', sectionId: 'authenticator', title: 'App autenticador', keywords: 'autenticador, microsoft authenticator, google authenticator, totp, código, duas etapas, 2fa, códigos de recuperação' },
  { categoryId: 'security', sectionId: 'two-factor', title: 'Verificação em duas etapas', keywords: '2fa, dois fatores, duas etapas, código, verificação, segurança' },
  { categoryId: 'security', sectionId: 'login-alerts', title: 'Avisos de login', keywords: 'novo login, aviso de login, e-mail, notificação, novo dispositivo, segurança' },
  { categoryId: 'security', sectionId: 'sessions', title: 'Sessões ativas', keywords: 'sessões, dispositivos, navegadores, encerrar sessão, sair de outros dispositivos, segurança' },
  { categoryId: 'connections', title: 'Conexões', keywords: 'github, myanimelist, anime, link, contas, mural, widgets, redes sociais' },
  { categoryId: 'activity', title: 'Compartilhar atividade', keywords: 'jogando, jogo, jogos, app, apps, atividade, compartilhar, ocultar, steam, rich presence' },
  { categoryId: 'privacy', sectionId: 'presence', title: 'Status', keywords: 'status, ausente, ausente automaticamente, inativo, presença' },
  { categoryId: 'privacy', sectionId: 'blocked', title: 'Contas bloqueadas', keywords: 'bloqueado, desbloquear, bloquear, privacidade' },
  { categoryId: 'privacy', sectionId: 'data-export', title: 'Baixar meus dados', keywords: 'baixar dados, exportar, cópia dos dados, backup, lgpd, portabilidade, download' },
  { categoryId: 'appearance', sectionId: 'theme', title: 'Tema', keywords: 'tema, cores, black, preto, old, antigo, graphite, grafite, aparência' },
  { categoryId: 'appearance', sectionId: 'density', title: 'Densidade', keywords: 'densidade, compacta, compacto, confortável, espaçamento, espaço, linhas, aparência' },
  { categoryId: 'appearance', sectionId: 'typography', title: 'Tamanho do texto e fonte', keywords: 'texto, fonte, tamanho, letra, tipografia, maior, menor, figtree, sistema, acessibilidade, aparência' },
  { categoryId: 'appearance', sectionId: 'time-format', title: 'Formato de tempo', keywords: 'hora, horário, 12 horas, 24 horas, am, pm' },
  { categoryId: 'av', sectionId: 'voice', title: 'Voz', keywords: 'microfone, mic, alto-falante, fone, volume, testar microfone, entrada, saída' },
  { categoryId: 'av', sectionId: 'input-profile', title: 'Perfil de entrada', keywords: 'isolamento de voz, estúdio, ruído, eco, processamento' },
  { categoryId: 'av', sectionId: 'video', title: 'Vídeo', keywords: 'vídeo, webcam, câmera, prévia' },
  { categoryId: 'av', sectionId: 'calls', title: 'Chamadas', keywords: 'banner, estatísticas, ocultar participantes, tiles' },
  { categoryId: 'chat', sectionId: 'uploads', title: 'Imagens e arquivos', keywords: 'compactar, imagem, anexo' },
  { categoryId: 'notifications', sectionId: 'overview', title: 'Notificações na área de trabalho', keywords: 'permissão, avisos, mensagens, push, área de trabalho, privacidade, conteúdo, texto da mensagem, prévia' },
  { categoryId: 'notifications', sectionId: 'sounds', title: 'Sons', keywords: 'volume, som, testar som, mudo, mensagem, menção, chamada, prévia' },
  { categoryId: 'downloads', sectionId: 'windows-app', title: 'App para Windows', keywords: 'baixar, download, windows, computador, pc, desktop, instalador, exe, aplicativo, app' },
  { categoryId: 'downloads', sectionId: 'web-app', title: 'Web app', keywords: 'instalar, instalação, app, pwa, tela de início, atalho, ícone, adicionar à tela de início, celular, iphone, android' },
  { categoryId: 'desktop', sectionId: 'desktop-startup', title: 'Iniciar com o computador', keywords: 'iniciar, inicialização, login, ligar, computador, sistema, minimizado, bandeja' },
  { categoryId: 'desktop', sectionId: 'desktop-window', title: 'Manter aberto ao fechar a janela', keywords: 'fechar, bandeja, barra de menus, segundo plano, janela, sair' },
  { categoryId: 'support', sectionId: 'support-tickets', title: 'Suporte', keywords: 'ajuda, ticket, chamado, dúvida, problema, contato, equipe, atendimento, falar com o suporte' },
  { categoryId: 'desktop', sectionId: 'desktop-updates', title: 'Atualizações do aplicativo', keywords: 'atualizar, atualização, versão, novidades, baixar' },
];
