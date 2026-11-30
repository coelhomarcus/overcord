import { ClockCounterClockwiseIcon, DashboardIcon, FileArchiveIcon, FlagIcon, HardDrivesIcon, MegaphoneIcon, PersonFeedbackIcon, PlugConnectedIcon, ScrollIcon, SquaresFourIcon, SupportIcon, UsersIcon, WebhooksLogoIcon, type IconComponent } from '@/shared/ui/icons';
// Labels are one or two short words: the sidebar keeps each on a single line, and the page's own
// title can say more ("Chamadas" opens "Chamadas e transmissões").
export interface AdminSection {
  id: 'overview' | 'call-metrics' | 'users' | 'servers' | 'webhooks' | 'connections' | 'reports' | 'support' | 'feedback' | 'official' | 'audit' | 'system' | 'backup';
  label: string;
  icon: IconComponent;
}

interface AdminGroup {
  label?: string;
  sections: AdminSection[];
}

const OVERVIEW: AdminSection = { id: 'overview', label: 'Visão geral', icon: DashboardIcon };
export const ADMIN_GROUPS: AdminGroup[] = [
  { sections: [OVERVIEW, { id: 'call-metrics', label: 'Chamadas', icon: ClockCounterClockwiseIcon }] },
  {
    label: 'Gestão',
    sections: [
      { id: 'users', label: 'Usuários', icon: UsersIcon },
      { id: 'servers', label: 'Servidores', icon: SquaresFourIcon },
      { id: 'webhooks', label: 'Webhooks', icon: WebhooksLogoIcon },
      { id: 'connections', label: 'Conexões', icon: PlugConnectedIcon },
    ],
  },
  {
    label: 'Moderação',
    sections: [{ id: 'reports', label: 'Denúncias', icon: FlagIcon }],
  },
  {
    label: 'Comunidade',
    sections: [
      { id: 'support', label: 'Suporte', icon: SupportIcon },
      { id: 'feedback', label: 'Feedback', icon: PersonFeedbackIcon },
      { id: 'official', label: 'Conta oficial', icon: MegaphoneIcon },
    ],
  },
  {
    label: 'Operação',
    sections: [
      { id: 'audit', label: 'Auditoria', icon: ScrollIcon },
      { id: 'system', label: 'Sistema', icon: HardDrivesIcon },
      { id: 'backup', label: 'Backup', icon: FileArchiveIcon },
    ],
  },
];

export const ADMIN_PATH = '/admin';

export function adminSectionPath(section: AdminSection): string {
  return section.id === 'overview' ? ADMIN_PATH : `${ADMIN_PATH}/${section.id}`;
}

/** A detail page belongs to the same section as its list. */
export function sectionForPath(pathname: string): AdminSection | null {
  const segment = pathname.split('/')[2];
  if (!segment) return OVERVIEW;
  for (const group of ADMIN_GROUPS) {
    const found = group.sections.find((section) => section.id === segment && section.id !== 'overview');
    if (found) return found;
  }
  return null;
}
