import Code from 'kubai-icons-react/icons/code';
import Diamond from 'kubai-icons-react/icons/diamond';
import Heart from 'kubai-icons-react/icons/heart';
import type { KubaiIconComponent, KubaiIconProps } from 'kubai-icons-react';

// The profile badges there are, in the order a profile shows them. Keep in step with the server
// catalog (server/src/modules/badges/badgeCatalog.ts). Each icon is imported on its own, so the
// apps carry only these few of the Kubai set. `turbo` is never stored: the server adds it to a profile
// while the account holds Turbo, so it is not one an admin grants.

const BADGES = [
  {
    id: 'turbo', icon: Diamond, color: '#A35BFF',
    name: 'Turbo', description: 'Assina o Turbo e ajuda a manter o Overcord no ar.',
  },
  {
    id: 'developer', icon: Code, color: '#5B8CFF',
    name: 'Desenvolvedor', description: 'Faz parte do desenvolvimento oficial do Overcord ou contribuiu com o projeto.',
  },
  {
    id: 'supporter', icon: Heart, color: '#F0509A',
    name: 'Apoiador', description: 'Ajudou financeiramente a manter o Overcord no ar.',
  },
] as const satisfies readonly { id: string; icon: KubaiIconComponent; color: string; name: string; description: string }[];

export type BadgeId = (typeof BADGES)[number]['id'];

/** The badges an admin gives and takes by hand: all but Turbo's, which follows the account's Turbo. */
export const GRANTABLE_BADGES = BADGES.filter((badge) => badge.id !== 'turbo');

/** A badge an account holds, as the server sends it. */
export interface HeldBadge { id: BadgeId; grantedAt: string }

function badgeInfo(id: string) {
  return BADGES.find((badge) => badge.id === id);
}

/** Leaves out a badge this build does not know yet (a newer server) and keeps catalog order. */
export function knownBadges<T extends { id: string }>(badges: readonly T[] | undefined): (T & { id: BadgeId })[] {
  const known = (badges ?? []).filter((badge): badge is T & { id: BadgeId } => !!badgeInfo(badge.id));
  return known.sort((a, b) => BADGES.findIndex((x) => x.id === a.id) - BADGES.findIndex((x) => x.id === b.id));
}

export const badgeName = (id: BadgeId): string => badgeInfo(id)?.name ?? id;
export const badgeDescription = (id: BadgeId): string => badgeInfo(id)?.description ?? '';

/** The badge's icon in its own colour. Without `title` it is decorative. */
export function BadgeIcon({ id, size = 20, ...props }: { id: BadgeId } & Omit<KubaiIconProps, 'color'>) {
  const badge = badgeInfo(id);
  if (!badge) return null;
  const Icon = badge.icon;
  return <Icon size={size} color={badge.color} {...props} />;
}
