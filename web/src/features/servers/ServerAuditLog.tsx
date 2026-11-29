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
import { LOCALE } from '@/shared/lib/locale';
import {
  SERVER_AUDIT_ACTIONS, fetchAllServerMembers, fetchServerAuditLog,
  type AuditChange, type ServerAuditAction, type ServerAuditEntry, type ServerMemberEntry,
} from './serversApi';
import { PERMISSION_LABEL } from './permissionText';

const ACTION_NAMES: Record<ServerAuditAction, string> = {
  'server.update': 'Atualizar servidor',
  'server.transfer': 'Transferir servidor',
  'member.kick': 'Expulsar membro',
  'member.ban': 'Banir membro',
  'member.unban': 'Revogar banimento',
  'member.roles_update': 'Alterar cargos do membro',
  'member.voice_disconnect': 'Desconectar da voz',
  'member.voice_move': 'Mover na voz',
  'role.create': 'Criar cargo',
  'role.update': 'Atualizar cargo',
  'role.delete': 'Excluir cargo',
  'role.reorder': 'Reordenar cargos',
  'channel.create': 'Criar canal',
  'channel.update': 'Atualizar canal',
  'channel.delete': 'Excluir canal',
  'category.create': 'Criar categoria',
  'category.update': 'Atualizar categoria',
  'category.delete': 'Excluir categoria',
  'permissions.update': 'Alterar permissões',
  'invite.create': 'Criar convite',
  'invite.revoke': 'Revogar convite',
  'webhook.create': 'Criar webhook',
  'webhook.update': 'Atualizar webhook',
  'webhook.rotate': 'Trocar token do webhook',
  'webhook.delete': 'Excluir webhook',
  'message.delete': 'Apagar mensagem',
  'message.pin': 'Fixar mensagem',
  'message.unpin': 'Desafixar mensagem',
  'sound.create': 'Adicionar som',
  'sound.update': 'Editar som',
  'sound.delete': 'Remover som',
  'emoji.create': 'Adicionar emoji',
  'emoji.update': 'Renomear emoji',
  'emoji.delete': 'Remover emoji',
  'sticker.create': 'Adicionar figurinha',
  'sticker.update': 'Editar figurinha',
  'sticker.delete': 'Remover figurinha',
};

/** Each line already wraps its name or label: `actor` and `target` can be filter buttons. */
interface SentenceParts { actor: ReactNode; target: ReactNode; channel: ReactNode; author: ReactNode; subject: ReactNode }

const SENTENCES: Record<ServerAuditAction, (p: SentenceParts) => ReactNode> = {
  'server.update': (p) => <>{p.actor} atualizou o servidor</>,
  'server.transfer': (p) => <>{p.actor} transferiu o servidor para {p.target}</>,
  'member.kick': (p) => <>{p.actor} expulsou {p.target}</>,
  'member.ban': (p) => <>{p.actor} baniu {p.target}</>,
  'member.unban': (p) => <>{p.actor} revogou o banimento de {p.target}</>,
  'member.roles_update': (p) => <>{p.actor} alterou os cargos de {p.target}</>,
  'member.voice_disconnect': (p) => <>{p.actor} desconectou {p.target} de {p.channel}</>,
  'member.voice_move': (p) => <>{p.actor} moveu {p.target} de canal de voz</>,
  'role.create': (p) => <>{p.actor} criou o cargo {p.target}</>,
  'role.update': (p) => <>{p.actor} atualizou o cargo {p.target}</>,
  'role.delete': (p) => <>{p.actor} excluiu o cargo {p.target}</>,
  'role.reorder': (p) => <>{p.actor} reordenou os cargos</>,
  'channel.create': (p) => <>{p.actor} criou o canal {p.target}</>,
  'channel.update': (p) => <>{p.actor} atualizou o canal {p.target}</>,
  'channel.delete': (p) => <>{p.actor} excluiu o canal {p.target}</>,
  'category.create': (p) => <>{p.actor} criou a categoria {p.target}</>,
  'category.update': (p) => <>{p.actor} atualizou a categoria {p.target}</>,
  'category.delete': (p) => <>{p.actor} excluiu a categoria {p.target}</>,
  'permissions.update': (p) => <>{p.actor} alterou as permissões de {p.subject} em {p.target}</>,
  'invite.create': (p) => <>{p.actor} criou o convite {p.target}</>,
  'invite.revoke': (p) => <>{p.actor} revogou o convite {p.target}</>,
  'webhook.create': (p) => <>{p.actor} criou o webhook {p.target}</>,
  'webhook.update': (p) => <>{p.actor} atualizou o webhook {p.target}</>,
  'webhook.rotate': (p) => <>{p.actor} trocou o token do webhook {p.target}</>,
  'webhook.delete': (p) => <>{p.actor} excluiu o webhook {p.target}</>,
  'message.delete': (p) => <>{p.actor} apagou uma mensagem de {p.author} em {p.channel}</>,
  'message.pin': (p) => <>{p.actor} fixou uma mensagem de {p.author} em {p.channel}</>,
  'message.unpin': (p) => <>{p.actor} desafixou uma mensagem de {p.author} em {p.channel}</>,
  'sound.create': (p) => <>{p.actor} adicionou o som {p.target}</>,
  'sound.update': (p) => <>{p.actor} editou o som {p.target}</>,
  'sound.delete': (p) => <>{p.actor} removeu o som {p.target}</>,
  'emoji.create': (p) => <>{p.actor} adicionou o emoji {p.target}</>,
  'emoji.update': (p) => <>{p.actor} renomeou o emoji {p.target}</>,
  'emoji.delete': (p) => <>{p.actor} removeu o emoji {p.target}</>,
  'sticker.create': (p) => <>{p.actor} adicionou a figurinha {p.target}</>,
  'sticker.update': (p) => <>{p.actor} editou a figurinha {p.target}</>,
  'sticker.delete': (p) => <>{p.actor} removeu a figurinha {p.target}</>,
};

const FIELD_NAMES: Partial<Record<string, string>> = {
  category: 'Categoria',
  position: 'Posição',
  name: 'Nome',
  icon: 'Ícone',
  topic: 'Tópico',
  permissionsSynced: 'Sincronizado com a categoria',
  color: 'Cor',
  permissions: 'Permissões',
  hoist: 'Exibir separadamente',
  mentionable: 'Mencionável',
  order: 'Ordem',
  roles: 'Cargos',
  allow: 'Permitidas',
  deny: 'Negadas',
  maxUses: 'Usos máximos',
  expiresAt: 'Expira em',
  channel: 'Canal',
  type: 'Tipo',
  emoji: 'Emoji',
  volume: 'Volume',
  avatar: 'Avatar',
  reason: 'Motivo',
  description: 'Descrição',
  gameChat: 'Chat do jogo',
};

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
  const label = FIELD_NAMES[change.key] ?? change.key;
  const { before, after } = change;

  // a set that gained and lost members reads better as + and − than as two lists
  const setDiff = (was: string[], now: string[], name: (item: string) => string) => {
    const added = now.filter((item) => !was.includes(item));
    const removed = was.filter((item) => !now.includes(item));
    return (
      <span className="flex flex-wrap gap-1">
        {added.map((item) => <span key={`+${item}`} className="rounded-sm bg-green/15 px-1.5 text-green">+ {name(item)}</span>)}
        {removed.map((item) => <span key={`-${item}`} className="rounded-sm bg-red/15 px-1.5 text-red-text">− {name(item)}</span>)}
        {!added.length && !removed.length && <span>nenhum</span>}
      </span>
    );
  };

  let body;
  if (change.key === 'permissions' || change.key === 'allow' || change.key === 'deny') {
    body = setDiff(permissionNames(Number(before ?? 0)), permissionNames(Number(after ?? 0)), (name) => PERMISSION_LABEL[name as PermissionName]);
  } else if (change.key === 'roles') {
    body = setDiff((before as string[] | null) ?? [], (after as string[] | null) ?? [], (name) => name);
  } else if (change.key === 'order') {
    // stored lowest first; the role list shows the highest on top
    const top = (list: unknown) => [...((list as string[] | null) ?? [])].reverse().join(', ');
    body = <span className="flex flex-col"><span>Antes: {top(before)}</span><span>Depois: {top(after)}</span></span>;
  } else {
    const show = (value: unknown) => {
      if (value === null || value === undefined || value === '') return <span className="text-text-muted">nenhum</span>;
      if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
      if (change.key === 'color' && typeof value === 'string') return <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full" style={{ background: value }} />{value}</span>;
      if (change.key === 'icon' || change.key === 'avatar') return 'imagem';
      // 'playground': channels created as playgrounds, before the block game left
      if (change.key === 'type') return value === 'voice' ? 'voz' : value === 'playground' ? 'playground' : 'texto';
      if (change.key === 'expiresAt' && typeof value === 'string') return new Date(value).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' });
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
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const actorName = entry.actor?.displayName || entry.actorLabel || 'Conta excluída';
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
    author: name(String(extra.author ?? '') || 'Conta excluída'),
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
            ? SENTENCES[entry.action](parts)
            : <span>{actorName}: {entry.action}</span>}
        </p>
        <span className="flex flex-wrap items-center gap-x-3 text-caption text-text-muted">
          <time dateTime={entry.at}>{new Date(entry.at).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' })}</time>
          {hasDetails && (
            <button type="button" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((value) => !value)}
              className="inline-flex items-center gap-1 rounded hover:text-text-primary focus-ring">
              {open ? <CaretDownIcon size={12} aria-hidden /> : <CaretRightIcon size={12} aria-hidden />}
              Detalhes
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
  const actionOptions = [{ value: ALL, label: 'Todas' }, ...SERVER_AUDIT_ACTIONS.map((action) => ({ value: action, label: ACTION_NAMES[action] }))];
  const memberOptions = [{ value: ALL, label: 'Todos' }, ...members.map((m) => ({ value: m.user.id, label: m.user.displayName }))];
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
      <SectionTitle description="Quem mudou o quê neste servidor, e quando. Os registros mais antigos são apagados com o tempo.">Registro de auditoria</SectionTitle>
      {/* the column, not the window, decides: on a tablet it is too narrow for three fields in a row */}
      <div className="@container flex flex-col gap-3">
        <div className="grid grid-cols-2 items-end gap-3 @[600px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          {select('Filtrar por usuário', filters.actor, memberOptions, (actor) => setFilters((f) => ({ ...f, actor })))}
          {select('Filtrar por ação', filters.action, actionOptions, (action) => setFilters((f) => ({ ...f, action })))}
          <label className={cn(FIELD_LABEL, 'col-span-2 @[600px]:col-span-1')}>
            Período
            <DateRangePicker label="Período" value={{ from: filters.from, to: filters.to }} max={todayKey()}
              className="@[600px]:min-w-56" onChange={({ from, to }) => setFilters((f) => ({ ...f, from, to }))} />
          </label>
        </div>
        {(filters.target || filtered) && (
          <div className="flex flex-wrap items-center gap-2">
            {filters.target && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-fill-subtle py-0.5 pl-3 pr-1 text-caption text-text-primary">
                {`Alvo: ${filters.target.label}`}
                <button type="button" aria-label="Remover filtro de alvo" onClick={() => setFilters((f) => ({ ...f, target: null }))}
                  className="relative grid size-5 touch-target place-items-center rounded-full text-text-muted focus-ring hover:bg-fill-hover hover:text-text-primary">
                  <XIcon size={12} weight="fill" />
                </button>
              </span>
            )}
            {filtered && <Button type="button" size="sm" variant="ghost" onClick={() => setFilters(NO_FILTERS)}>Limpar filtros</Button>}
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-label text-red-text">{error}</p>}
      {!loading && !error && items.length === 0 && (
        filtered ? (
          <EmptyState
            illustration="filter"
            title="Nenhum registro com esses filtros"
            description="Ajuste ou limpe os filtros para ver tudo."
            action={<Button type="button" variant="secondary" size="sm" onClick={() => setFilters(NO_FILTERS)}>Limpar filtros</Button>}
          />
        ) : <EmptyState illustration="document" title="Nada registrado ainda" description="Mudanças em cargos, canais, membros e convites ficam registradas aqui." />
      )}
      {items.length > 0 && (
        <ul aria-label="Registro de auditoria" aria-busy={loading} className="flex flex-col divide-y divide-border-divider">
          {items.map((entry) => (
            <Entry key={entry.id} entry={entry}
              onFilterActor={(actor) => setFilters((f) => ({ ...f, actor }))}
              onFilterTarget={(target) => setFilters((f) => ({ ...f, target }))} />
          ))}
        </ul>
      )}
      {loading && items.length === 0 && (
        <SkeletonGroup label="Carregando…" className="flex flex-col divide-y divide-border-divider">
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
      {loading && items.length > 0 && <p role="status" className="text-label text-text-muted">Carregando…</p>}
      {cursor && !loading && <Button type="button" variant="secondary" className="self-start" onClick={() => void loadMore()}>Carregar mais</Button>}
    </>
  );
}
