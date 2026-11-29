import { useId } from 'react';
import type { AdminUserProfile } from '@/features/admin/adminApi';
import { BadgeIcon, badgeName, knownBadges } from '@/features/badges/badgeCatalog';
import { Avatar, colorFor } from '@/shared/Avatar';
import { LOCALE } from '@/shared/lib/locale';
import { cn } from '@/shared/lib/utils';
import { ArrowSquareOutIcon, AtIcon } from '@/shared/ui/icons';
import { EmptyState } from '@/shared/ui/empty-state';
import { BrandLogo } from './brandLogos';
import { BANNER_ASPECT_RATIO, bannerStyle, linkInfo, type LinkInfo } from './profileLinks';
import { WallWidgetCard } from './WallWidgetCard';

// The profile modal of the app (web/src/features/profile/ProfileModal.tsx) as a visitor sees it,
// drawn in the app's own dark theme (the `.profile-preview` scope in admin.css) and at its size:
// the card on the left, the Wall on the right. Read-only: nothing in it acts on the account.

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

type Presence = 'online' | 'idle' | 'dnd' | 'offline';
const PRESENCE_LABEL: Record<Presence, string> = { online: 'Disponível', idle: 'Ausente', dnd: 'Não perturbe', offline: 'Offline' };
const PRESENCE_FILL: Record<Presence, string> = { online: 'bg-green', idle: 'bg-yellow', dnd: 'bg-red', offline: 'bg-text-muted' };

/** What a visitor sees: an invisible account reads as offline. */
function visiblePresence(profile: AdminUserProfile['profile']): Presence {
  if (!profile.online) return 'offline';
  return profile.presence === 'idle' || profile.presence === 'dnd' ? profile.presence : profile.presence === 'invisible' ? 'offline' : 'online';
}

/** The app lightens a profile colour too dark for its dark surfaces before the Wall draws with it. */
const readableAccent = (color: string) => (/^#[0-9a-f]{6}$/i.test(color) ? `oklch(from ${color} max(l, 0.55) c h)` : color);

// The account a profile URL points at, per site, as the connection cards name it.
const ACCOUNT_PATHS: Partial<Record<LinkInfo['kind'], RegExp>> = {
  github: /^\/([a-z\d][a-z\d-]{0,38})\/?$/i, myanimelist: /^\/profile\/([\w-]+)\/?$/i, steam: /^\/id\/([\w-]+)\/?$/i,
  twitch: /^\/([a-z\d_]+)\/?$/i, twitter: /^\/([a-z\d_]{1,15})\/?$/i, instagram: /^\/([\w.]+)\/?$/i,
  youtube: /^\/(?:@|c\/|user\/)([\w.-]+)\/?$/i, tiktok: /^\/@([\w.]+)\/?$/i, threads: /^\/@([\w.]+)\/?$/i,
  bluesky: /^\/profile\/([\w.-]+)\/?$/i, reddit: /^\/(?:u|user)\/([\w-]+)\/?$/i, kick: /^\/([\w-]+)\/?$/i,
  linkedin: /^\/in\/([\w-]+)\/?$/i, soundcloud: /^\/([\w-]+)\/?$/i, pinterest: /^\/([\w-]+)\/?$/i,
  behance: /^\/([\w-]+)\/?$/i, dribbble: /^\/([\w-]+)\/?$/i, telegram: /^\/([\w]+)\/?$/i,
};

function describeLink(link: LinkInfo, steamConnection?: { url: string; label: string }) {
  const url = new URL(link.url);
  const handle = ACCOUNT_PATHS[link.kind]?.exec(url.pathname)?.[1];
  const account = steamConnection?.url === link.url ? steamConnection.label : handle ? `@${handle}` : null;
  if (account) return { account, title: account, detail: null };
  const host = url.hostname.replace(/^www\./, '');
  return { account: null, title: link.label, detail: host === link.label ? null : host };
}

function PreviewConnections({ links, steamConnection }: { links: string[]; steamConnection?: { url: string; label: string } }) {
  const headingId = useId();
  const items = links.map(linkInfo).filter((item): item is LinkInfo => !!item);
  if (!items.length) return null;
  return (
    <section aria-labelledby={headingId} className="@container">
      <h3 id={headingId} className="text-caption font-medium text-text-muted">Conexões</h3>
      <ul className="mt-2 grid grid-cols-1 gap-2 @[28rem]:grid-cols-2">
        {items.map((link) => {
          const { account, title, detail } = describeLink(link, steamConnection);
          return (
            <li key={link.url} className="min-w-0">
              <a href={link.url} target="_blank" rel="noreferrer" aria-label={account ? `Abrir ${account} em ${link.label}` : `Abrir ${link.label}`}
                className="group flex min-h-14 min-w-0 items-center gap-3 rounded-lg border border-border-subtle bg-bg-secondary px-3 py-2 transition-colors duration-100 hover:border-border-strong hover:bg-bg-hover focus-ring">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-bg-tertiary text-text-primary"><BrandLogo kind={link.kind} size={16} /></span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-label font-medium text-text-primary">{title}</span>
                  {detail && <span className="truncate text-caption text-text-muted">{detail}</span>}
                </span>
                <ArrowSquareOutIcon aria-hidden size={14} className="shrink-0 text-text-muted opacity-0 transition-opacity duration-100 group-hover:opacity-100" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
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
  const { profile, wall } = data;
  const presence = visiblePresence(profile);
  const accent = readableAccent(colorFor(profile.id, profile.avatarColor));

  return (
    <div className="profile-preview" data-testid="profile-preview">
      {/* the modal's frame: one scroll on a narrow screen, each column its own from md up */}
      <div className="profile-preview-frame scrollbar-none overflow-y-auto @[48rem]:grid @[48rem]:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] @[48rem]:grid-rows-[minmax(0,1fr)] @[48rem]:overflow-hidden">
        <div className="scrollbar-none @[48rem]:min-h-0 @[48rem]:overflow-y-auto @[48rem]:border-r @[48rem]:border-border-default">
          <div className="overflow-hidden bg-bg-modal">
            <div className="w-full" style={{ ...bannerStyle(profile), aspectRatio: BANNER_ASPECT_RATIO }} />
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
                <PreviewConnections links={profile.profileLinks} steamConnection={data.steamConnection} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-col border-t border-border-default @[48rem]:border-t-0">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-4 @[48rem]:p-5">
            {/* the app's tab row; the preview has only the Wall, what every visitor opens on */}
            <div role="presentation" className="flex h-auto w-full flex-none gap-4 shadow-[inset_0_-1px_0_var(--color-border-default)]">
              <span className="relative flex h-11 items-center text-body font-semibold text-text-primary">
                Mural
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-text-primary" />
              </span>
            </div>
            <div className="scrollbar-none min-h-0 @[48rem]:-mx-5 @[48rem]:flex-1 @[48rem]:overflow-y-auto @[48rem]:overscroll-contain @[48rem]:px-5">
              <section aria-label="Mural" className="flex min-w-0 flex-col gap-4">
                {wall.widgets.length === 0
                  ? <EmptyState size="compact" title="Nada no Mural ainda" description="Este usuário ainda não publicou widgets no Mural." />
                  : wall.widgets.map((widget) => (
                    <div key={`${widget.connection?.id ?? 'games'}:${widget.type}`} className="w-full min-w-0"><WallWidgetCard widget={widget} accent={accent} /></div>
                  ))}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
