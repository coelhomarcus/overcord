// Pure rules of per-server and per-channel/DM notification settings. The server stores and validates them;
// the client applies them in web/src/features/notifications/notificationSettings.ts (sounds, desktop
// notifications and unread badges).

const NOTIFICATION_LEVELS = ['all', 'mentions', 'nothing'] as const;
export type NotificationLevel = typeof NOTIFICATION_LEVELS[number];

/** What a mute may last, in minutes; 'forever' lasts until the person turns it off. */
const MUTE_DURATIONS_MINUTES = [15, 60, 480, 1440] as const;
export type MuteDuration = typeof MUTE_DURATIONS_MINUTES[number] | 'forever';

export interface NotificationSetting {
  /** null inherits: a channel from its server, a server or a DM from "all". */
  level: NotificationLevel | null;
  muted: boolean;
  /** Only read while `muted`; null there means until turned off. */
  mutedUntil: Date | null;
}

export const isNotificationLevel = (value: unknown): value is NotificationLevel =>
  typeof value === 'string' && (NOTIFICATION_LEVELS as readonly string[]).includes(value);

export const isMuteDuration = (value: unknown): value is MuteDuration =>
  value === 'forever' || (MUTE_DURATIONS_MINUTES as readonly unknown[]).includes(value);

export function isMutedNow(setting: NotificationSetting | null | undefined, now: Date): boolean {
  return !!setting?.muted && (setting.mutedUntil === null || setting.mutedUntil.getTime() > now.getTime());
}

export interface NotificationSettingChange {
  /** null goes back to inheriting. */
  level?: NotificationLevel | null;
  /** false unmutes. */
  mute?: MuteDuration | false;
}

/** The setting after one change from the menu. An expired mute reads as no mute, so it is dropped too. */
export function applyNotificationChange(current: NotificationSetting | null, change: NotificationSettingChange, now: Date): NotificationSetting {
  const base: NotificationSetting = current && isMutedNow(current, now) ? current : { level: current?.level ?? null, muted: false, mutedUntil: null };
  const level = change.level === undefined ? base.level : change.level;
  if (change.mute === undefined) return { ...base, level };
  if (change.mute === false) return { level, muted: false, mutedUntil: null };
  return {
    level, muted: true,
    mutedUntil: change.mute === 'forever' ? null : new Date(now.getTime() + change.mute * 60_000),
  };
}

/** A setting that says nothing: its row is deleted rather than kept. */
export const isDefaultSetting = (setting: NotificationSetting, now: Date): boolean => setting.level === null && !isMutedNow(setting, now);
