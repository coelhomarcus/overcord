import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { BellIcon, BellSlashIcon } from '@/shared/ui/icons';
import {
  DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger,
} from '@/shared/ui/primitives/dropdown-menu';
import { announce } from '@/shared/lib/announce';
import { logger } from '@/shared/lib/logger';
import { useRoom } from '@/state/RoomContext';
import { mutedUntilText } from './mutedUntilText';
import { MUTE_DURATIONS_MINUTES, NOTIFICATION_LEVELS, type MuteDuration, type NotificationLevel, type NotificationSettingChange } from './notificationSettings';
import { useTimeFormat } from '@/shared/lib/timeFormat';

function getUnmuteLabel(translate = uiI18n.getFixedT(null, 'notifications')) {
  return {
    server: translate('optionReactivateServer'),
    channel: translate('optionReactivateChannel'),
    direct: translate('optionReactivateConversation'),
  } as const;
}

function getMuteLabel(translate = uiI18n.getFixedT(null, 'notifications')) {
  return {
    server: translate('optionSilenceServer'),
    channel: translate('optionOpenMessage'),
    direct: translate('optionSilenceConversation'),
  } as const;
}

function getMuteDurationLabel(translate = uiI18n.getFixedT(null, 'notifications')): Record<MuteDuration, string> {
  return {
    15: translate('optionForMinutes'),
    60: translate('optionForHour'),
    480: translate('optionForHours'),
    1440: translate('optionForHours2'),
    forever: translate('optionUntilIUnmuteIt'),
  };
}

function getLevelLabel(translate = uiI18n.getFixedT(null, 'notifications')) {
  return {
    all: translate('optionOpenMessage2'),
    mentions: translate('optionOnlyMentions'),
    nothing: 'Nada',
  } as const;
}

const log = logger.child({ component: 'notification-settings' });

/** A server, or a text channel (with its server) or a DM (serverId null). */
export type NotificationTarget = { scope: 'server'; id: string } | { scope: 'conversation'; id: string; serverId: string | null };

const MUTE_CHOICES: MuteDuration[] = [...MUTE_DURATIONS_MINUTES, 'forever'];
// the channel radio's "use the server's level"; never sent, it maps to null
const INHERIT = 'inherit';

/** "Mute …" (a submenu of durations) or "Unmute …", then the level, for any menu built on Base UI's Menu:
 * the global context menu (a row or a server icon) and the dropdowns (server header, channel header). */
export function NotificationMenuItems({ target }: { target: NotificationTarget }) {
  const { t: translateUi } = useTranslation('notifications');
  const timeFormat = useTimeFormat();
  const { notificationSettings, updateNotificationSetting, isNotificationMuted } = useRoom('notificationSettings', 'updateNotificationSetting', 'isNotificationMuted');
  const kind = target.scope === 'server' ? 'server' : target.serverId ? 'channel' : 'direct';
  const own = target.scope === 'server' ? notificationSettings.servers[target.id] : notificationSettings.conversations[target.id];
  const muted = isNotificationMuted(target.scope, target.id);
  const serverLevel: NotificationLevel = target.scope === 'conversation' && target.serverId
    ? notificationSettings.servers[target.serverId]?.level ?? 'all' : 'all';
  const levelValue = own?.level ?? (kind === 'channel' ? INHERIT : 'all');
  const serverMuted = target.scope === 'conversation' && !!target.serverId && isNotificationMuted('server', target.serverId);

  function change(next: NotificationSettingChange) {
    updateNotificationSetting(target.scope, target.id, next).catch((err: unknown) => {
      // the menu has closed and the choice stays as it was, which is what the next open shows
      log.warn('notification setting change failed', { err: err instanceof Error ? err.message : String(err) });
      announce(translateUi('couldNotChangeNotificationSettingsTryAgain'));
    });
  }

  function pickLevel(value: unknown) {
    if (value === INHERIT) return change({ level: null });
    if (!NOTIFICATION_LEVELS.includes(value as NotificationLevel)) return;
    // "all" is what a server or a DM already inherits, so it is stored as nothing at all
    change({ level: value === 'all' && kind !== 'channel' ? null : value as NotificationLevel });
  }

  return (
    <>
      {muted ? (
        <DropdownMenuItem onClick={() => change({ mute: false })}>
          <BellIcon size={16} />
          <span className="flex min-w-0 flex-col">
            <span>{getUnmuteLabel(translateUi)[kind]}</span>
            <span className="text-caption text-text-muted">{mutedUntilText(own?.mutedUntil ?? null, timeFormat)}</span>
          </span>
        </DropdownMenuItem>
      ) : (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <BellSlashIcon size={16} />
            <span>{getMuteLabel(translateUi)[kind]}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {MUTE_CHOICES.map((duration) => (
              <DropdownMenuItem key={duration} onClick={() => change({ mute: duration })}>
                {getMuteDurationLabel(translateUi)[duration]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
      {serverMuted && (
        <DropdownMenuItem disabled>
          <BellSlashIcon size={16} />
          <span>{translateUi('serverIsSilenced')}</span>
        </DropdownMenuItem>
      )}
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <BellIcon size={16} />
          <span>{translateUi('notifications')}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup value={levelValue} onValueChange={pickLevel}>
            {kind === 'channel' && (
              <DropdownMenuRadioItem value={INHERIT}>{translateUi('serverPatternValue1', { value1: getLevelLabel(translateUi)[serverLevel] })}</DropdownMenuRadioItem>
            )}
            {NOTIFICATION_LEVELS.map((level) => (
              <DropdownMenuRadioItem key={level} value={level}>{getLevelLabel(translateUi)[level]}</DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </>
  );
}
