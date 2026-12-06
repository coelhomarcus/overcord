import { ClockCounterClockwiseIcon, DashboardIcon, FileArchiveIcon, FlagIcon, HardDrivesIcon, MegaphoneIcon, ScrollIcon, SquaresFourIcon, SupportIcon, UsersIcon, WebhooksLogoIcon, type IconComponent } from '@/shared/ui/icons';
// Labels are one or two short words: the sidebar keeps each on a single line, and the page's own
// title can say more ("Chamadas" opens "Chamadas e transmissões").
export interface AdminSection {
  id: 'overview' | 'call-metrics' | 'users' | 'servers' | 'webhooks' | 'reports' | 'support' | 'official' | 'audit' | 'system' | 'backup';
  icon: IconComponent;
}

interface AdminGroup {
  labelKey?: 'management' | 'moderation' | 'community' | 'operations';
  sections: AdminSection[];
}

const OVERVIEW: AdminSection = { id: 'overview', icon: DashboardIcon };
export const ADMIN_GROUPS: AdminGroup[] = [
  { sections: [OVERVIEW, { id: 'call-metrics', icon: ClockCounterClockwiseIcon }] },
  {
    labelKey: 'management',
    sections: [
      { id: 'users', icon: UsersIcon },
      { id: 'servers', icon: SquaresFourIcon },
      { id: 'webhooks', icon: WebhooksLogoIcon },
    ],
  },
  {
    labelKey: 'moderation',
    sections: [{ id: 'reports', icon: FlagIcon }],
  },
  {
    labelKey: 'community',
    sections: [
      { id: 'support', icon: SupportIcon },
      { id: 'official', icon: MegaphoneIcon },
    ],
  },
  {
    labelKey: 'operations',
    sections: [
      { id: 'audit', icon: ScrollIcon },
      { id: 'system', icon: HardDrivesIcon },
      { id: 'backup', icon: FileArchiveIcon },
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
