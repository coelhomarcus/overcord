import { useTranslation } from 'react-i18next';
import { DesktopIcon, DeviceMobileIcon, SignOutIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { endOtherSessions, endSession } from '@/shared/api/api';
import type { AccountSession } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { formatTime } from '@/shared/lib/formatChatTime';
import { Button } from '@/shared/ui/primitives/button';
import { SETTINGS_ACTION_BUTTON } from '@/shared/ui/settings-layout';
import { describeUserAgent } from './describeUserAgent';
import { useTimeFormat } from '@/shared/lib/timeFormat';
import { plural } from '@/shared/lib/plural';

/** The account's signed-in browsers, this one first. Ending one signs that browser out on the spot (the
 * server cuts its socket too). */
export function SessionsSettings({ sessions, onEnded }: { sessions: AccountSession[]; onEnded: (ids: string[]) => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const timeFormat = useTimeFormat();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ordered = [...sessions].sort((a, b) => Number(b.current) - Number(a.current));
  const others = sessions.filter((s) => !s.current);

  async function end(id: string) {
    setError(null);
    setPendingId(id);
    try {
      await endSession(id);
      onEnded([id]);
    } catch (err) {
      setError(describeApiError(err, translateUi('couldNotSignOut')));
    } finally {
      setPendingId(null);
    }
  }

  async function endAll() {
    setError(null);
    setPendingId('all');
    try {
      await endOtherSessions();
      onEnded(others.map((s) => s.id));
    } catch (err) {
      setError(describeApiError(err, translateUi('couldNotSignOut')));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="text-label text-red-text">{error}</p>}
      <ul aria-label={translateUi('activeSessions')} className="flex flex-col divide-y divide-border-divider rounded-lg border border-border-divider">
        {ordered.map((session) => {
          const device = describeUserAgent(session.userAgent);
          const name = device.automated
            ? 'Aplicativo ou script'
            : device.browser && device.os
              ? `${device.browser} em ${device.os}`
              : device.browser ?? (device.os ? `Desconhecido no ${device.os}` : 'Navegador desconhecido');
          const Icon = device.mobile ? DeviceMobileIcon : DesktopIcon;
          return (
            <li key={session.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <Icon size={28} aria-hidden className="flex-none text-text-muted" />
              <div className="min-w-0 flex-1 basis-48">
                <p className="flex flex-wrap items-center gap-2 text-body font-medium text-text-primary">
                  <span className="break-words" title={session.userAgent || undefined}>{name}</span>
                  {session.current && (
                    <span className="rounded-sm bg-green/15 px-1.5 py-0.5 text-caption font-medium text-green">{translateUi('thisMeeting')}</span>
                  )}
                </p>
                <p className="text-label text-text-muted">
                  {[
                    session.ip && session.ip !== '?' ? session.ip : null,
                    session.current ? translateUi('activateNow') : translateUi('lastUseValue1', { value1: formatTime(Date.parse(session.lastSeenAt), timeFormat) }),
                  ].filter(Boolean).join(' · ')}
                </p>
                <p className="text-caption text-text-muted">{`Entrou em ${formatTime(Date.parse(session.createdAt), timeFormat)}`}</p>
              </div>
              {!session.current && (
                <Button
                  type="button"
                  variant="danger-outline"
                  size="sm"
                  disabled={pendingId !== null}
                  aria-label={translateUi('endSessionName', { name })}
                  onClick={() => void end(session.id)}
                >
                  <SignOutIcon size={16} aria-hidden />
                  <span>{translateUi('end')}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {others.length > 0 ? (
        <Button type="button" variant="danger-outline" size="lg" className={`w-fit ${SETTINGS_ACTION_BUTTON}`} disabled={pendingId !== null} onClick={() => setConfirmAll(true)}>
          <SignOutIcon size={18} aria-hidden />
          <span>{translateUi('closeAllOthers')}</span>
        </Button>
      ) : (
        <p className="text-label text-text-muted">{translateUi('noOtherActiveSessions')}</p>
      )}
      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={translateUi('shutDownTheOtherSessions')}
        description={plural(others.length, translateUi('lengthAnotherBrowserWillBeDisconnectedFromYourAccountOnTime', { length: others.length }), translateUi('lengthOtherBrowsersWillBeDisconnectedFromYourAccountOnTime', { length: others.length }))}
        confirmLabel={translateUi('closeAllOthers')}
        destructive
        onConfirm={() => void endAll()}
      />
    </div>
  );
}
