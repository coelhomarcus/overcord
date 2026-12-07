import { i18n as uiI18n } from '@/shared/i18n';
import { Trans, useTranslation } from 'react-i18next';
import { CaretDownIcon, CaretRightIcon, XIcon } from '@/shared/ui/icons';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Avatar } from '@/shared/Avatar';
import { describeApiError } from '@/shared/api/errorText';
import { Button } from '@/shared/ui/primitives/button';
import { DateRangePicker } from '@/shared/ui/primitives/date-picker';
import { todayKey } from '@/shared/lib/calendarDay';
import { cn } from '@/shared/lib/utils';
import { EmptyState } from '@/shared/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import type { ServerSummary } from '@/shared/types/protocol';
import { PERMISSIONS, hasPermission, type PermissionName } from './permissionBits';
import { SectionTitle } from './SettingsShell';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { currentLocale } from '@/shared/lib/locale';
import {
  SERVER_AUDIT_ACTIONS, fetchAllServerMembers, fetchServerAuditLog,
  type AuditChange, type ServerAuditAction, type ServerAuditEntry, type ServerMemberEntry,
} from './serversApi';
import { getPermissionLabel } from './permissionText';

function getActionNames(translate = uiI18n.getFixedT(null, 'servers')): Record<ServerAuditAction, string> {
  return {
    'server.update': translate('optionUpdateServer'),
    'server.transfer': translate('optionDownloadServer'),
    'member.kick': translate('optionKickingMember'),
    'member.ban': translate('optionBanMember'),
    'member.unban': translate('optionRepealBan'),
    'member.roles_update': translate('optionChangeMemberPositions'),
    'member.voice_disconnect': translate('optionDisconnectFromVoice'),
    'member.voice_move': translate('optionMoveInVoice'),
    'role.create': translate('optionCreateJob'),
    'role.update': translate('optionRefreshJob'),
    'role.delete': translate('optionDeleteJob'),
    'role.reorder': translate('optionReschedulePosts'),
    'channel.create': translate('optionCreateChannel'),
    'channel.update': translate('optionUpdateChannel'),
    'channel.delete': translate('optionDeleteChannel'),
    'category.create': translate('optionCreateCategory'),
    'category.update': translate('optionUpdateCategory'),
    'category.delete': translate('optionDeleteCategory'),
    'permissions.update': translate('optionChangePermissions'),
    'invite.create': translate('optionCreateInvitation'),
    'invite.revoke': translate('optionRepealInvitation'),
    'webhook.create': translate('optionCreateWebhook'),
    'webhook.update': 'Atualizar webhook',
    'webhook.rotate': translate('optionSwapWebhookToken'),
    'webhook.delete': translate('optionDeleteWebhook'),
    'message.delete': translate('optionOpenMessage'),
    'message.pin': translate('optionFixMessage'),
    'message.unpin': translate('optionUnpinMessage'),
    'sound.create': translate('optionAddSound'),
    'sound.update': translate('optionEditSound'),
    'sound.delete': translate('optionRemoveSound'),
    'emoji.create': translate('optionAddEmoji'),
    'emoji.update': 'Renomear emoji',
    'emoji.delete': translate('optionRemoveEmoji'),
    'sticker.create': translate('optionAddFigurine'),
    'sticker.update': translate('optionEditCard'),
    'sticker.delete': translate('optionRemoveFigurine'),
  };
}

/** Each line already wraps its name or label: `actor` and `target` can be filter buttons. */
interface SentenceParts { actor: ReactNode; target: ReactNode; channel: ReactNode; author: ReactNode; subject: ReactNode }

const SENTENCE_KEY = {
  'server.update': 'sentenceServerUpdate',
  'server.transfer': 'sentenceServerTransfer',
  'member.kick': 'sentenceMemberKick',
  'member.ban': 'sentenceMemberBan',
  'member.unban': 'sentenceMemberUnban',
  'member.roles_update': 'sentenceMemberRolesUpdate',
  'member.voice_disconnect': 'sentenceMemberVoiceDisconnect',
  'member.voice_move': 'sentenceMemberVoiceMove',
  'role.create': 'sentenceRoleCreate',
  'role.update': 'sentenceRoleUpdate',
  'role.delete': 'sentenceRoleDelete',
  'role.reorder': 'sentenceRoleReorder',
  'channel.create': 'sentenceChannelCreate',
  'channel.update': 'sentenceChannelUpdate',
  'channel.delete': 'sentenceChannelDelete',
  'category.create': 'sentenceCategoryCreate',
  'category.update': 'sentenceCategoryUpdate',
  'category.delete': 'sentenceCategoryDelete',
  'permissions.update': 'sentencePermissionsUpdate',
  'invite.create': 'sentenceInviteCreate',
  'invite.revoke': 'sentenceInviteRevoke',
  'webhook.create': 'sentenceWebhookCreate',
  'webhook.update': 'sentenceWebhookUpdate',
  'webhook.rotate': 'sentenceWebhookRotate',
  'webhook.delete': 'sentenceWebhookDelete',
  'message.delete': 'sentenceMessageDelete',
  'message.pin': 'sentenceMessagePin',
  'message.unpin': 'sentenceMessageUnpin',
  'sound.create': 'sentenceSoundCreate',
  'sound.update': 'sentenceSoundUpdate',
  'sound.delete': 'sentenceSoundDelete',
  'emoji.create': 'sentenceEmojiCreate',
  'emoji.update': 'sentenceEmojiUpdate',
  'emoji.delete': 'sentenceEmojiDelete',
  'sticker.create': 'sentenceStickerCreate',
  'sticker.update': 'sentenceStickerUpdate',
  'sticker.delete': 'sentenceStickerDelete',
} as const satisfies Record<ServerAuditAction, string>;

function getFieldNames(translate = uiI18n.getFixedT(null, 'servers')): Partial<Record<string, string>> {
  return {
    category: translate('optionCategory'),
    position: translate('optionPosition'),
    name: translate('optionName'),
    icon: translate('optionIcon'),
    topic: translate('optionTopic'),
    permissionsSynced: translate('optionSynchronizedWithCategory'),
    color: translate('optionColour'),
    permissions: translate('optionPermissions'),
    hoist: 'Exibir separadamente',
    mentionable: translate('optionMentionable'),
    order: translate('optionOrder'),
    roles: translate('optionRoles'),
    allow: 'Permitidas',
    deny: 'Negadas',
    maxUses: translate('optionMaximumUses'),
    expiresAt: 'Expira em',
    channel: translate('optionChannel'),
    type: 'Tipo',
    emoji: 'Emoji',
    volume: 'Volume',
    avatar: 'Avatar',
    reason: translate('optionReason'),
    description: translate('optionDescription'),
    gameChat: translate('optionGameChat'),
  };
}

const ALL = 'all';
const FIELD_LABEL = 'flex min-w-0 flex-col gap-1.5 text-caption font-medium text-text-muted';

interface Filters { action: string; actor: string; target: { id: string; label: string } | null; from: string; to: string }
const NO_FILTERS: Filters = { action: ALL, actor: ALL, target: null, from: '', to: '' };

/** A picked day as the instant it starts in the viewer's own time zone. */
const dayStart = (day: string): string | undefined => (day ? new Date(`${day}T00:00:00`).toISOString() : undefined);
/** The server's upper bound is exclusive: "up to this day" is the start of the next one. */
function nextDayStart(day: string): string | undefined {
  if (!day) return undefined;
  const date = new Date(`${day}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date.toISOString();
}

const isKnownAction = (action: string): action is ServerAuditAction => (SERVER_AUDIT_ACTIONS as readonly string[]).includes(action);

function permissionNames(bits: number): PermissionName[] {
  return (Object.keys(PERMISSIONS) as PermissionName[]).filter((name) => hasPermission(bits, PERMISSIONS[name]));
}

function ChangeLine({ change }: { change: AuditChange }) {
  const { t: translateUi } = useTranslation('servers');
  const label = getFieldNames(translateUi)[change.key] ?? change.key;
  const { before, after } = change;

  // a set that gained and lost members reads better as + and − than as two lists
  const setDiff = (was: string[], now: string[], name: (item: string) => string) => {
    const added = now.filter((item) => !was.includes(item));
    const removed = was.filter((item) => !now.includes(item));
    return (
      <span className="flex flex-wrap gap-1">
        {added.map((item) => <span key={`+${item}`} className="rounded-sm bg-green/15 px-1.5 text-green">+ {name(item)}</span>)}
        {removed.map((item) => <span key={`-${item}`} className="rounded-sm bg-red/15 px-1.5 text-red-text">− {name(item)}</span>)}
        {!added.length && !removed.length && <span>{translateUi('none')}</span>}
      </span>
    );
  };

  let body;
  if (change.key === 'permissions' || change.key === 'allow' || change.key === 'deny') {
    body = setDiff(permissionNames(Number(before ?? 0)), permissionNames(Number(after ?? 0)), (name) => getPermissionLabel(translateUi)[name as PermissionName]);
  } else if (change.key === 'roles') {
    body = setDiff((before as string[] | null) ?? [], (after as string[] | null) ?? [], (name) => name);
  } else if (change.key === 'order') {
    // stored lowest first; the role list shows the highest on top
    const top = (list: unknown) => [...((list as string[] | null) ?? [])].reverse().join(', ');
    body = <span className="flex flex-col"><span>{translateUi('before')} {top(before)}</span><span>{translateUi('then')} {top(after)}</span></span>;
  } else {
    const show = (value: unknown) => {
      if (value === null || value === undefined || value === '') return <span className="text-text-muted">{translateUi('none')}</span>;
      if (typeof value === 'boolean') return value ? translateUi('yes') : translateUi('noIDonT');
      if (change.key === 'color' && typeof value === 'string') return <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full" style={{ background: value }} />{value}</span>;
      if (change.key === 'icon' || change.key === 'avatar') return translateUi('image');
      // 'playground': channels created as playgrounds, before the block game left
      if (change.key === 'type') return value === 'voice' ? translateUi('voice') : value === 'playground' ? 'playground' : translateUi('text');
      if (change.key === 'expiresAt' && typeof value === 'string') return new Date(value).toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' });
      return String(value);
    };
    body = before === null
      ? <span>{show(after)}</span>
      : <span className="flex flex-wrap items-center gap-1.5"><span className="line-through decoration-text-muted">{show(before)}</span><span aria-hidden>→</span><span>{show(after)}</span></span>;
  }
  return (
    <li className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 max-sm:grid-cols-1 max-sm:gap-0.5">
      <span className="text-text-muted">{label}</span>
      <span className="min-w-0 break-words text-text-primary">{body}</span>
    </li>
  );
}

function Entry({ entry, onFilterActor, onFilterTarget }: {
  entry: ServerAuditEntry;
  onFilterActor: (userId: string) => void;
  onFilterTarget: (target: { id: string; label: string }) => void;
}) {
  const { t: translateUi } = useTranslation('servers');
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const actorName = entry.actor?.displayName || entry.actorLabel || translateUi('accountExcluded');
  const targetName = entry.targetUser?.displayName || entry.targetLabel || entry.targetId;
  const changes = entry.detail.changes ?? [];
  const extra = entry.detail as Record<string, unknown>;
  const name = (text: string, onClick?: () => void) => (onClick
    ? <button type="button" onClick={onClick} className="rounded-sm font-semibold text-text-strong focus-ring hover:underline">{text}</button>
    : <strong className="font-semibold text-text-strong">{text}</strong>);
  const parts: SentenceParts = {
    actor: name(actorName, entry.actorId ? () => onFilterActor(entry.actorId!) : undefined),
    target: name(targetName, entry.targetId ? () => onFilterTarget({ id: entry.targetId, label: targetName }) : undefined),
    channel: name(String(extra.channel ?? '')),
    author: name(String(extra.author ?? '') || translateUi('accountExcluded')),
    subject: name(String(extra.subjectLabel ?? '')),
  };
  const hasDetails = changes.length > 0 || !!entry.reason;

  return (
    <li className="flex gap-3 py-3">
      {entry.actor
        ? <Avatar id={entry.actor.id} name={entry.actor.displayName} avatar={entry.actor.avatar} avatarColor={entry.actor.avatarColor} size={36} />
        : <span aria-hidden className="size-9 flex-none rounded-full bg-fill-subtle" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-label text-text-secondary">
          {isKnownAction(entry.action)
            ? <Trans ns="servers" i18nKey={SENTENCE_KEY[entry.action]} components={{
              actor: <>{parts.actor}</>, target: <>{parts.target}</>, channel: <>{parts.channel}</>, author: <>{parts.author}</>, subject: <>{parts.subject}</>,
            }} />
            : <span>{actorName}: {entry.action}</span>}
        </p>
        <span className="flex flex-wrap items-center gap-x-3 text-caption text-text-muted">
          <time dateTime={entry.at}>{new Date(entry.at).toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' })}</time>
          {hasDetails && (
            <button type="button" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((value) => !value)}
              className="inline-flex items-center gap-1 rounded hover:text-text-primary focus-ring">
              {open ? <CaretDownIcon size={12} aria-hidden /> : <CaretRightIcon size={12} aria-hidden />}
              {translateUi('details')}
            </button>
          )}
        </span>
        {open && (
          <ul id={detailsId} className="mt-1 flex flex-col gap-1.5 rounded-lg bg-fill-subtle p-3 text-caption">
            {entry.reason && <ChangeLine change={{ key: 'reason', before: null, after: entry.reason }} />}
            {changes.map((change) => <ChangeLine key={change.key} change={change} />)}
          </ul>
        )}
      </div>
    </li>
  );
}

/** Read-only by design: nothing in the API edits or removes an entry. */
export function ServerAuditLog({ server }: { server: ServerSummary }) {
  const { t: translateUi } = useTranslation('servers');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [members, setMembers] = useState<ServerMemberEntry[]>([]);
  const [items, setItems] = useState<ServerAuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAllServerMembers(server.id).then((next) => { if (!cancelled) setMembers(next); }).catch(() => {});
    return () => { cancelled = true; };
  }, [server.id]);

  const query = {
    action: filters.action === ALL ? undefined : filters.action,
    actor: filters.actor === ALL ? undefined : filters.actor,
    target: filters.target?.id,
    from: dayStart(filters.from),
    to: nextDayStart(filters.to),
  };
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchServerAuditLog(server.id, JSON.parse(queryKey))
      .then((page) => { if (!cancelled) { setItems(page.items); setCursor(page.nextCursor); } })
      .catch((err) => { if (!cancelled) { setItems([]); setCursor(null); setError(describeApiError(err)); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [server.id, queryKey]);

  async function loadMore() {
    if (!cursor) return;
    setLoading(true);
    try {
      const page = await fetchServerAuditLog(server.id, query, cursor);
      setItems((current) => [...current, ...page.items.filter((item) => !current.some((c) => c.id === item.id))]);
      setCursor(page.nextCursor);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
    }
  }

  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const actionOptions = [{ value: ALL, label: translateUi('all') }, ...SERVER_AUDIT_ACTIONS.map((action) => ({ value: action, label: getActionNames(translateUi)[action] }))];
  const memberOptions = [{ value: ALL, label: translateUi('all2') }, ...members.map((m) => ({ value: m.user.id, label: m.user.displayName }))];
  // someone picked from a row who has since left the server is still a valid filter
  if (filters.actor !== ALL && !memberOptions.some((o) => o.value === filters.actor)) {
    const known = items.find((item) => item.actorId === filters.actor);
    memberOptions.push({ value: filters.actor, label: known?.actor?.displayName || known?.actorLabel || filters.actor });
  }

  const select = (label: string, value: string, options: { value: string; label: string }[], onChange: (next: string) => void) => (
    <label className={FIELD_LABEL}>
      {label}
      <Select value={value} onValueChange={(next) => { if (next) onChange(String(next)); }}>
        <SelectTrigger aria-label={label} className="h-10 w-full">
          <SelectValue>{() => options.find((o) => o.value === value)?.label ?? value}</SelectValue>
        </SelectTrigger>
        <SelectContent align="start">
          {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );

  return (
    <>
      <SectionTitle description={translateUi('whoChangedWhatOnThisServerAndWhen')}>{translateUi('auditLog')}</SectionTitle>
      {/* the column, not the window, decides: on a tablet it is too narrow for three fields in a row */}
      <div className="@container flex flex-col gap-3">
        <div className="grid grid-cols-2 items-end gap-3 @[600px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          {select(translateUi('filterPerUser'), filters.actor, memberOptions, (actor) => setFilters((f) => ({ ...f, actor })))}
          {select(translateUi('filterByAction'), filters.action, actionOptions, (action) => setFilters((f) => ({ ...f, action })))}
          <label className={cn(FIELD_LABEL, 'col-span-2 @[600px]:col-span-1')}>
            {translateUi('period')}
            <DateRangePicker label={translateUi('period')} value={{ from: filters.from, to: filters.to }} max={todayKey()}
              className="@[600px]:min-w-56" onChange={({ from, to }) => setFilters((f) => ({ ...f, from, to }))} />
          </label>
        </div>
        {(filters.target || filtered) && (
          <div className="flex flex-wrap items-center gap-2">
            {filters.target && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-fill-subtle py-0.5 pl-3 pr-1 text-caption text-text-primary">
                {`Alvo: ${filters.target.label}`}
                <button type="button" aria-label={translateUi('removeTargetFilter')} onClick={() => setFilters((f) => ({ ...f, target: null }))}
                  className="relative grid size-5 touch-target place-items-center rounded-full text-text-muted focus-ring hover:bg-fill-hover hover:text-text-primary">
                  <XIcon size={12} weight="fill" />
                </button>
              </span>
            )}
            {filtered && <Button type="button" size="sm" variant="ghost" onClick={() => setFilters(NO_FILTERS)}>{translateUi('clearFilters')}</Button>}
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-label text-red-text">{error}</p>}
      {!loading && !error && items.length === 0 && (
        filtered ? (
          <EmptyState
            illustration="filter"
            title={translateUi('noRecordWithTheseFilters')}
            description={translateUi('adjustOrCleanTheFiltersToSeeEverything')}
            action={<Button type="button" variant="secondary" size="sm" onClick={() => setFilters(NO_FILTERS)}>{translateUi('clearFilters')}</Button>}
          />
        ) : <EmptyState illustration="document" title={translateUi('noActivityRecordedYet')} description={translateUi('changesInPositionsChannelsMembersAndInvitationsAreRecordedHere')} />
      )}
      {items.length > 0 && (
        <ul aria-label={translateUi('auditLog')} aria-busy={loading} className="flex flex-col divide-y divide-border-divider">
          {items.map((entry) => (
            <Entry key={entry.id} entry={entry}
              onFilterActor={(actor) => setFilters((f) => ({ ...f, actor }))}
              onFilterTarget={(target) => setFilters((f) => ({ ...f, target }))} />
          ))}
        </ul>
      )}
      {loading && items.length === 0 && (
        <SkeletonGroup label={translateUi('loading')} className="flex flex-col divide-y divide-border-divider">
          {['w-64', 'w-48', 'w-56', 'w-40'].map((width, index) => (
            <div key={index} className="flex gap-3 py-3">
              <Skeleton shape="circle" className="size-9" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex h-[1lh] items-center text-label"><Skeleton shape="text" className={width} /></span>
                <span className="flex h-[1lh] items-center text-caption"><Skeleton shape="text" className="h-2.5 w-24" /></span>
              </div>
            </div>
          ))}
        </SkeletonGroup>
      )}
      {loading && items.length > 0 && <p role="status" className="text-label text-text-muted">{translateUi('loading')}</p>}
      {cursor && !loading && <Button type="button" variant="secondary" className="self-start" onClick={() => void loadMore()}>{translateUi('loadMore')}</Button>}
    </>
  );
}
