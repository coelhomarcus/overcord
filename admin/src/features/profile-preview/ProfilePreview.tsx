import type { AdminUserProfile } from '@/features/admin/adminApi';
import { BadgeIcon, badgeName, knownBadges } from '@/features/badges/badgeCatalog';
import { Avatar, colorFor } from '@/shared/Avatar';
import { LOCALE } from '@/shared/lib/locale';
import { cn } from '@/shared/lib/utils';
import { AtIcon } from '@/shared/ui/icons';


const formatDate = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

type Presence = 'online' | 'idle' | 'dnd' | 'offline';
const PRESENCE_LABEL: Record<Presence, string> = { online: 'Disponível', idle: 'Ausente', dnd: 'Não perturbe', offline: 'Offline' };
const PRESENCE_FILL: Record<Presence, string> = { online: 'bg-green', idle: 'bg-yellow', dnd: 'bg-red', offline: 'bg-text-muted' };

/** What a visitor sees: an invisible account reads as offline. */
function visiblePresence(profile: AdminUserProfile['profile']): Presence {
  if (!profile.online) return 'offline';
  return profile.presence === 'idle' || profile.presence === 'dnd' ? profile.presence : profile.presence === 'invisible' ? 'offline' : 'online';
}

function CustomStatusBubble({ custom }: { custom: NonNullable<AdminUserProfile['profile']['customStatus']> }) {
  const shell = 'border border-border-strong bg-bg-tertiary';
  const full = [custom.emoji, custom.text].filter(Boolean).join(' ');
  return (
    <div className="relative isolate -mt-2 -ml-4 w-fit max-w-full">
      <div title={full} className={cn(shell, 'flex min-w-0 items-start gap-1.5 rounded-2xl px-3 py-1.5 text-label text-text-primary')}>
        {custom.emoji && <span aria-hidden={!!custom.text} className={cn('flex-none leading-5', !custom.text && 'text-heading')}>{custom.emoji}</span>}
        {custom.text && <span className="line-clamp-2 min-w-0 leading-5 wrap-break-word">{custom.text}</span>}
      </div>
      <span aria-hidden className={cn('absolute -bottom-[7px] left-4 -z-10 size-3.5 rounded-full', shell)} />
      <span aria-hidden className="pointer-events-none absolute -bottom-[6px] left-[17px] z-10 size-3 rounded-full bg-bg-tertiary" />
      <span aria-hidden className={cn('absolute -bottom-[13px] left-2.5 size-2 rounded-full', shell)} />
    </div>
  );
}

function PreviewBadges({ badges }: { badges: AdminUserProfile['badges'] }) {
  const held = knownBadges(badges);
  if (!held.length) return null;
  return (
    <ul aria-label="Insígnias" className="flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-lg bg-fill-subtle p-0.5">
      {held.slice(0, 6).map((badge) => (
        <li key={badge.id} className="flex">
          <span title={`${badgeName(badge.id)} · desde ${formatDate(badge.grantedAt)}`} aria-label={badgeName(badge.id)} role="img"
            className="flex size-7 items-center justify-center rounded-md transition-colors hover:bg-fill-hover">
            <BadgeIcon id={badge.id} size={20} />
          </span>
        </li>
      ))}
      {held.length > 6 && <li className="flex h-7 items-center px-1.5 text-label font-semibold text-text-secondary">{`+${held.length - 6}`}</li>}
    </ul>
  );
}

export function ProfilePreview({ data }: { data: AdminUserProfile }) {
  const { profile } = data;
  const presence = visiblePresence(profile);
  const bannerStyle = profile.banner
    ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.24)), url(${JSON.stringify(profile.banner)})` }
    : { backgroundColor: colorFor(profile.id, profile.avatarColor) };

  return (
    <div className="profile-preview max-w-md" data-testid="profile-preview">
      <div className="overflow-hidden bg-bg-modal">
        <div className="w-full bg-cover bg-center" style={{ ...bannerStyle, aspectRatio: 16 / 9 }} />
        <div className="px-6 pb-6">
          <div className="-mt-12 flex items-end gap-3">
            <div className="relative rounded-full bg-bg-modal p-1">
              <Avatar id={profile.id} name={profile.displayName} avatar={profile.avatar} poster={profile.avatarPoster} avatarColor={profile.avatarColor} size={92} />
              <span role="img" aria-label={PRESENCE_LABEL[presence]}
                className={cn('absolute right-1 bottom-1 block size-5 overflow-hidden rounded-full border-4 border-current text-bg-modal', PRESENCE_FILL[presence])}>
                {presence === 'idle' && <span className="absolute top-0 left-0 size-1/2 rounded-full bg-current" />}
                {presence === 'dnd' && <span className="absolute top-1/2 left-1/2 h-1/4 w-3/4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-4 self-stretch">
              {profile.customStatus && <CustomStatusBubble custom={profile.customStatus} />}
            </div>
          </div>

          <div className="mt-3 flex min-w-0 flex-col gap-1">
            <h2 className="min-w-0 text-display font-bold break-words text-text-primary">{profile.displayName}</h2>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <p className="flex min-w-0 items-center gap-0.5 truncate text-label text-text-muted">
                <AtIcon size={14} aria-hidden className="flex-none" />
                <span className="truncate">{profile.username}</span>
              </p>
              <PreviewBadges badges={data.badges} />
            </div>
          </div>

          {profile.bio && (
            <div className="mt-4">
              <h3 className="text-caption font-medium text-text-muted">Bio</h3>
              <p className="mt-0.5 whitespace-pre-wrap wrap-break-word text-label text-text-secondary select-text">{profile.bio}</p>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-5">
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-caption font-medium text-text-muted">Membro desde</dt>
                <dd className="mt-0.5 text-label text-text-secondary">{formatDate(profile.memberSince)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
