import { ArrowDownIcon, ArrowUpIcon, CrownIcon, MagnifyingGlassIcon, PlusIcon, ShieldIcon, TrashIcon, UserIcon, XIcon } from '@/shared/ui/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import type { Area } from 'react-easy-crop';
import { Avatar } from '@/shared/Avatar';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { FloatingBar } from '@/shared/FloatingBar';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Switch } from '@/shared/ui/primitives/switch';
import { describeApiError } from '@/shared/api/errorText';
import { ROUTES } from '@/shared/lib/routes';
import { cn } from '@/shared/lib/utils';
import { useRoom, useRoomState } from '@/state/RoomContext';
import type { RoleSummary, ServerSummary } from '@/shared/types/protocol';
import { ImageCropDialog } from '@/shared/ImageCropDialog';
import { uploadCroppedProfileImage } from '@/shared/api/uploadCroppedProfileImage';
import { ServerSoundsPanel } from '@/features/soundboard/ServerSoundsPanel';
import { ServerEmojisPanel } from '@/features/emoji/ServerEmojisPanel';
import { ServerStickersPanel } from '@/features/stickers/ServerStickersPanel';
import { hasPermission, PERMISSIONS } from './permissionBits';
import { PERMISSION_SECTIONS, bitOf } from './permissionCatalog';
import { ServerIcon } from '@/shared/ui/ServerIcon';
import { SectionTitle, SettingsShell, type SettingsTab } from './SettingsShell';
import {
  banMember, createRole, deleteRole, deleteServer, fetchAllServerMembers, fetchBans, fetchInviteLinks, kickMember,
  revokeInviteLink, saveRoleOrder, setMemberRoles, transferServer, unbanMember, updateRole, updateServer,
  type ServerInvite, type ServerMemberEntry,
} from './serversApi';
import { can, memberColor, serverSettingsTabs, type ServerSettingsTab } from './serverUtils';
import { inviteUrl } from './inviteCode';
import { RoleColorPicker } from './RoleColorPicker';
import { canAssignRole, canManageRole, grantableBits, outranks } from './roleHierarchy';
import { ServerAuditLog } from './ServerAuditLog';
import { useSaveBar } from '@/shared/hooks/useSaveBar';
import { rememberProfilePreview } from '@/features/profile/profileCache';
import { LOCALE } from '@/shared/lib/locale';
import { MEMBER_ACTION_TEXT } from './memberActionText';
import { PERMISSION_LABEL } from './permissionText';
import { PERMISSION_HINT } from './permissionText';

const PERMISSION_SECTION_LABEL = {
  general: 'Permissões gerais do servidor',
  members: 'Permissões de membros',
  text: 'Permissões de canal de texto',
  voice: 'Permissões de canal de voz',
} as const;

type TabKey = ServerSettingsTab;

const TAB_LABEL: Record<TabKey, string> = {
  overview: 'Visão geral', roles: 'Cargos', members: 'Membros', invites: 'Convites', bans: 'Banimentos', soundboard: 'Soundboard',
  delete: 'Excluir servidor', auditLog: 'Registro de auditoria', emojis: 'Emojis', stickers: 'Figurinhas',
};

function useAction() {
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); return true; } catch (err) { setError(describeApiError(err)); return false; }
  }, []);
  return { error, run };
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? <p role="alert" className="text-label text-red-text">{error}</p> : null;
}

function Overview({ server }: { server: ServerSummary }) {
  const [name, setName] = useState(server.name);
  const [crop, setCrop] = useState<{ file: File; src: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { error, run } = useAction();
  useEffect(() => setName(server.name), [server.name]);
  const nameBar = useSaveBar(name, name !== server.name);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) setCrop({ file, src: URL.createObjectURL(file) });
  }

  async function confirmCrop(area: Area) {
    if (!crop) return;
    const { file } = crop;
    setUploading(true);
    setCrop(null);
    await run(async () => {
      const body = await uploadCroppedProfileImage(file, area);
      await updateServer(server.id, { icon: body.avatar });
    });
    setUploading(false);
  }

  return (
    <>
      <SectionTitle>Visão geral</SectionTitle>
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void nameBar.save(() => updateServer(server.id, { name })); }}>
        <label htmlFor="server-settings-name" className="text-body font-medium text-text-primary">Nome do servidor</label>
        <Input id="server-settings-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        <FloatingBar open={nameBar.visible} label="Salvar alterações do servidor" status={nameBar.status} error={nameBar.error} saveDisabled={!name.trim()}
          onReset={() => { setName(server.name); nameBar.clearError(); }} />
      </form>
      <hr className="border-border-divider" />
      <section className="flex items-start justify-between gap-6 max-sm:flex-col">
        <div className="flex flex-col gap-1">
          <h3 className="text-body font-medium text-text-primary">Ícone</h3>
          <p className="text-label text-text-secondary">Recomendamos uma imagem de, pelo menos, 512x512.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}>Alterar ícone</Button>
            {server.icon && <Button type="button" variant="danger-outline" onClick={() => void run(() => updateServer(server.id, { icon: '' }))}>Remover ícone</Button>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
        </div>
        <ServerIcon id={server.id} name={name || server.name} icon={server.icon} size={80} />
      </section>
      <ErrorLine error={error} />
      <ImageCropDialog open={!!crop} imageSrc={crop?.src ?? null} aspect={1} cropShape="round" title="Alterar ícone"
        onCancel={() => setCrop(null)} onConfirm={(area) => void confirmCrop(area)} />
    </>
  );
}

/** `grantable`: the bits this member may change; the others stay as they
 * are, greyed out, since the server refuses changing a bit you don't hold. */
function PermissionSwitches({ value, onChange, disabled, grantable }: { value: number; onChange: (next: number) => void; disabled?: boolean; grantable: number }) {
  const [confirmAdmin, setConfirmAdmin] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      {PERMISSION_SECTIONS.map((section) => (
        <section key={section.key} className="flex flex-col">
          <h4 className="pb-2 text-label font-semibold text-text-secondary">{PERMISSION_SECTION_LABEL[section.key]}</h4>
          {section.names.map((name) => {
            const bit = bitOf(name);
            return (
              <label key={name} className="flex items-start gap-4 border-b border-border-divider py-3">
                <span className="flex-1">
                  <span className="block text-body font-medium text-text-primary">{PERMISSION_LABEL[name]}</span>
                  <span className="block text-label text-text-secondary">{PERMISSION_HINT[name]}</span>
                </span>
                <Switch checked={hasPermission(value, bit)} disabled={disabled || !hasPermission(grantable, bit)}
                  onCheckedChange={(on) => {
                    // everything, past every channel's rules: worth a second look
                    if (on && bit === PERMISSIONS.ADMINISTRATOR) { setConfirmAdmin(true); return; }
                    onChange(on ? value | bit : value & ~bit);
                  }} />
              </label>
            );
          })}
        </section>
      ))}
      <ConfirmDialog open={confirmAdmin} onOpenChange={setConfirmAdmin} title="Dar Administrador?" description="Quem tiver este cargo poderá fazer tudo no servidor, inclusive passar por cima das regras de cada canal e mexer nos cargos abaixo do seu. Só dê para quem você confia totalmente."
        destructive confirmLabel="Dar Administrador" onConfirm={() => onChange(value | PERMISSIONS.ADMINISTRATOR)} />
    </div>
  );
}

function Roles({ server }: { server: ServerSummary }) {
  const { serverMemberRevision } = useRoom('serverMemberRevision');
  const state = useRoomState('me');
  const me = state.me.userId;
  const sorted = [...server.roles].sort((a, b) => b.position - a.position);
  // open on the highest role this member can actually change
  const [selectedId, setSelectedId] = useState<string>(
    (sorted.find((r) => !r.isDefault && canManageRole(server, me, r)) ?? sorted.find((r) => !r.isDefault) ?? sorted[0]!).id,
  );
  const role = server.roles.find((r) => r.id === selectedId) ?? sorted[0]!;
  const [draft, setDraft] = useState<RoleSummary>(role);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<ServerMemberEntry[]>([]);
  const [creating, setCreating] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const { error, run } = useAction();
  useEffect(() => setDraft(role), [role]);
  const revision = serverMemberRevision.get(server.id) ?? 0;
  useEffect(() => {
    let cancelled = false;
    fetchAllServerMembers(server.id).then((items) => { if (!cancelled) setMembers(items); }).catch(() => {});
    return () => { cancelled = true; };
  }, [server.id, revision]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(role);
  const bar = useSaveBar(draft, dirty);
  const saveBlocked = !draft.isDefault && !draft.name.trim();
  const movable = sorted.filter((r) => !r.isDefault);
  const editable = canManageRole(server, me, role);
  const grantable = grantableBits(server);
  const visibleRoles = sorted.filter((item) => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const memberCounts = new Map(sorted.map((item) => [item.id, members.filter((member) => member.roleIds.includes(item.id)).length]));

  function saveRole() {
    void bar.save(() => updateRole(role.id, { name: draft.isDefault ? undefined : draft.name, color: draft.color, permissions: draft.permissions, hoist: draft.hoist, mentionable: draft.mentionable }));
  }

  async function move(roleId: string, delta: 1 | -1) {
    const lowestFirst = [...movable].reverse().map((r) => r.id);
    const index = lowestFirst.indexOf(roleId);
    const target = index + delta;
    if (target < 0 || target >= lowestFirst.length) return;
    [lowestFirst[index], lowestFirst[target]] = [lowestFirst[target]!, lowestFirst[index]!];
    await run(() => saveRoleOrder(server.id, lowestFirst));
  }

  return (
    <>
      <SectionTitle description="Use cargos para organizar os membros e definir o que cada um pode fazer. Cargos mais acima mandam nos de baixo.">Cargos</SectionTitle>
      {/* side by side only when the settings column has room for both: on a
          tablet the column is far narrower than the window */}
      <div className="@container">
      <div className="flex flex-col gap-6 @[560px]:flex-row">
        <div className="flex w-full flex-none flex-col gap-0.5 @[560px]:w-52">
          <div className="relative mb-1">
            <MagnifyingGlassIcon size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar cargos" placeholder="Buscar cargos" className="pl-8" />
          </div>
          <Button type="button" variant={creating ? 'secondary' : 'default'} className="mb-2" onClick={() => { setCreating((value) => !value); setNewRoleName(''); }}>
            {creating ? <XIcon size={16} /> : <PlusIcon size={16} weight="fill" />} {creating ? 'Cancelar' : 'Criar cargo'}
          </Button>
          {creating && (
            <form className="mb-2 flex flex-col gap-2 rounded-lg border border-border-divider p-2" onSubmit={(event) => {
              event.preventDefault();
              const name = newRoleName.trim();
              if (!name) return;
              void run(async () => {
                const { roleId } = await createRole(server.id, { name });
                setSelectedId(roleId);
                setCreating(false);
                setNewRoleName('');
              });
            }}>
              <Input autoFocus value={newRoleName} maxLength={100} onChange={(event) => setNewRoleName(event.target.value)} placeholder="novo cargo" aria-label="Nome do cargo" />
              <Button type="submit" size="sm" disabled={!newRoleName.trim()}>Criar cargo</Button>
            </form>
          )}
          <div className="max-h-72 overflow-y-auto">
            {visibleRoles.map((r) => {
              const movableIndex = movable.findIndex((item) => item.id === r.id);
              return (
              <div key={r.id} className={cn('group/role flex min-h-10 items-center gap-1 rounded-lg pr-1', r.id === selectedId ? 'bg-nav-active text-text-strong' : 'text-text-secondary hover:bg-nav-hover hover:text-text-primary')}>
                <button type="button" onClick={() => setSelectedId(r.id)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-body font-medium focus-ring focus-visible:ring-inset">
                  <ShieldIcon size={18} weight="fill" className="flex-none" style={{ color: r.color || 'var(--color-text-muted)' }} />
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  <span className="flex flex-none items-center gap-1 text-caption text-text-muted" aria-label={`${memberCounts.get(r.id) ?? 0} membros`}>
                    <UserIcon size={13} />{memberCounts.get(r.id) ?? 0}
                  </span>
                </button>
                {!r.isDefault && (
                  <span className="flex gap-0.5">
                    {/* a move swaps two neighbours, so both have to be below the member's own role */}
                    <button type="button" aria-label="Subir" disabled={movableIndex === 0 || !canManageRole(server, me, r) || !canManageRole(server, me, movable[movableIndex - 1]!)} onClick={() => void move(r.id, 1)} className="grid place-items-center rounded p-1 text-text-muted focus-ring hover:text-text-primary disabled:opacity-30 pointer-coarse:size-11"><ArrowUpIcon size={14} /></button>
                    <button type="button" aria-label="Descer" disabled={movableIndex === movable.length - 1 || !canManageRole(server, me, r)} onClick={() => void move(r.id, -1)} className="grid place-items-center rounded p-1 text-text-muted focus-ring hover:text-text-primary disabled:opacity-30 pointer-coarse:size-11"><ArrowDownIcon size={14} /></button>
                  </span>
                )}
              </div>
              );
            })}
            {visibleRoles.length === 0 && <p className="px-2 py-3 text-caption text-text-muted">Nenhum cargo encontrado.</p>}
          </div>
        </div>
        <form className="flex min-w-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!saveBlocked && editable) saveRole(); }}>
          {role.isDefault && <p role="note" className="rounded-md bg-fill-subtle p-3 text-label text-text-secondary">O @everyone vale para todos os membros do servidor. O que você mudar aqui muda na hora para todo mundo.</p>}
          {!editable && <p role="note" className="rounded-md bg-fill-subtle p-3 text-label text-text-secondary">Este cargo está no seu nível ou acima, então você não pode mudá-lo.</p>}
          <div className="flex items-end gap-3">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-body font-medium text-text-primary">Nome do cargo</span>
              <Input value={draft.name} disabled={draft.isDefault || !editable} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <div className="flex flex-col gap-1.5">
              <span aria-hidden className="text-body font-medium text-text-primary">Cor</span>
              <RoleColorPicker value={draft.color} disabled={!editable} onChange={(color) => setDraft({ ...draft, color })} />
            </div>
          </div>
          {!draft.isDefault && (
            <>
              <label className="flex items-center justify-between gap-4 text-label">Exibir membros com este cargo separadamente<Switch checked={draft.hoist} disabled={!editable} onCheckedChange={(on) => setDraft({ ...draft, hoist: on })} /></label>
              <label className="flex items-center justify-between gap-4 text-label">
                <span className="flex flex-col gap-0.5">Permitir que qualquer pessoa mencione este cargo<span className="text-caption text-text-muted">Quem não tem a permissão de mencionar @everyone também pode notificar este cargo.</span></span>
                <Switch checked={draft.mentionable} disabled={!editable} onCheckedChange={(on) => setDraft({ ...draft, mentionable: on })} />
              </label>
            </>
          )}
          <PermissionSwitches value={draft.permissions} disabled={!editable} grantable={grantable} onChange={(permissions) => setDraft({ ...draft, permissions })} />
          <ErrorLine error={error} />
          {!role.isDefault && editable && (
            <div className="flex justify-end border-t border-border-divider pt-3">
              <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}><TrashIcon size={16} /> Excluir cargo</Button>
            </div>
          )}
        </form>
      </div>
      </div>
      {/* under both columns, not in the form's: the form column is too narrow for the bar on one line */}
      <FloatingBar open={bar.visible} label={`Salvar alterações do cargo ${role.name}`} status={bar.status} error={bar.error} saveDisabled={saveBlocked}
        onReset={() => { setDraft(role); bar.clearError(); }} onSave={saveRole} />
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title={`Excluir ${role.name}`} description="Quem tem este cargo perde as permissões que ele dava."
        destructive confirmLabel="Excluir cargo" onConfirm={() => void run(async () => { await deleteRole(role.id); setSelectedId(sorted[0]!.id); })} />
    </>
  );
}

function Members({ server, onOpenProfile }: { server: ServerSummary; onOpenProfile: (userId: string) => void }) {
  const { serverMemberRevision } = useRoom('serverMemberRevision');
  const state = useRoomState('me');
  const [members, setMembers] = useState<ServerMemberEntry[]>([]);
  const [confirm, setConfirm] = useState<{ kind: 'kick' | 'ban' | 'transfer'; member: ServerMemberEntry } | null>(null);
  const { error, run } = useAction();
  const revision = serverMemberRevision.get(server.id) ?? 0;
  useEffect(() => { void fetchAllServerMembers(server.id).then(setMembers).catch(() => {}); }, [server.id, revision]);
  const assignable = server.roles.filter((r) => !r.isDefault).sort((a, b) => b.position - a.position);
  const isOwner = server.ownerId === state.me.userId;
  const me = state.me.userId;

  return (
    <>
      <SectionTitle>Membros</SectionTitle>
      <ErrorLine error={error} />
      <ul className="flex flex-col divide-y divide-border-divider">
        {members.map((member) => {
          const above = outranks(server, me, { userId: member.user.id, roleIds: member.roleIds, isOwner: member.isOwner });
          // the server takes a member's roles only from someone above them, or their own roles below the member's top
          const reachable = above || member.user.id === me;
          return (
          <li key={member.user.id} className="flex flex-wrap items-center gap-3 py-3">
            {/* a 12rem basis, so the role chips and actions wrap under the name instead of squeezing it to a letter */}
            <button type="button" onClick={() => { rememberProfilePreview(member.user); onOpenProfile(member.user.id); }} className="flex min-w-0 flex-[1_1_12rem] items-center gap-3 rounded-md text-left focus-ring">
              <Avatar id={member.user.id} name={member.user.displayName} avatar={member.user.avatar} avatarColor={member.user.avatarColor} size={36} />
              <span className="min-w-0">
                <span className="flex items-center gap-1 truncate text-label font-semibold" style={{ color: memberColor(server, member.roleIds) || undefined }}>
                  {member.user.displayName}{member.isOwner && <CrownIcon size={14} weight="fill" className="text-yellow" />}
                </span>
                <span className="block truncate text-caption text-text-muted">@{member.user.username}</span>
              </span>
            </button>
            {can(server, PERMISSIONS.MANAGE_ROLES) && (
              <span className="flex flex-wrap gap-1">
                {assignable.map((role) => {
                  const held = member.roleIds.includes(role.id);
                  const changeable = reachable && (held ? canManageRole(server, me, role) : canAssignRole(server, me, role));
                  return (
                    <button key={role.id} type="button" aria-pressed={held} disabled={!changeable}
                      onClick={() => void run(() => setMemberRoles(server.id, member.user.id, held ? member.roleIds.filter((id) => id !== role.id) : [...member.roleIds, role.id]))}
                      className={cn('flex items-center gap-1 rounded-full border px-2 py-0.5 text-caption focus-ring disabled:cursor-not-allowed disabled:opacity-50', held ? 'border-border-strong bg-fill-active text-text-primary' : 'border-dashed border-border text-text-muted enabled:hover:text-text-primary')}>
                      <span className="size-2 rounded-full" style={{ background: role.color || 'var(--color-text-muted)' }} />{role.name}
                    </button>
                  );
                })}
              </span>
            )}
            {!member.isOwner && member.user.id !== state.me.userId && (
              <span className="flex gap-1">
                {above && can(server, PERMISSIONS.KICK_MEMBERS) && <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm({ kind: 'kick', member })}>Expulsar</Button>}
                {above && can(server, PERMISSIONS.BAN_MEMBERS) && <Button type="button" size="sm" variant="ghost" className="text-red-text" onClick={() => setConfirm({ kind: 'ban', member })}>Banir</Button>}
                {isOwner && <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm({ kind: 'transfer', member })}>Transferir posse</Button>}
              </span>
            )}
          </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        title={confirm ? MEMBER_ACTION_TEXT[confirm.kind].title(confirm.member.user.displayName) : ''}
        description={confirm ? MEMBER_ACTION_TEXT[confirm.kind].description : ''}
        destructive={confirm?.kind !== 'transfer'}
        confirmLabel={confirm ? MEMBER_ACTION_TEXT[confirm.kind].label : ''}
        onConfirm={() => {
          if (!confirm) return;
          const { kind, member } = confirm;
          void run(() => (kind === 'kick' ? kickMember(server.id, member.user.id) : kind === 'ban' ? banMember(server.id, member.user.id) : transferServer(server.id, member.user.id)));
        }}
      />
    </>
  );
}

function Invites({ server }: { server: ServerSummary }) {
  const [items, setItems] = useState<ServerInvite[]>([]);
  const { error, run } = useAction();
  const load = useCallback(() => fetchInviteLinks(server.id).then(({ items: next }) => setItems(next)).catch(() => {}), [server.id]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <SectionTitle>Convites</SectionTitle>
      <ErrorLine error={error} />
      {items.length === 0 ? <p className="text-label text-text-secondary">Nenhum convite ativo.</p> : (
        // Discord's invite table: a header row, then one hairline-ruled row per link
        <div role="table" aria-label="Links de convite ativos" className="flex flex-col text-label">
          <div role="row" className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_4rem_minmax(0,1.2fr)_2rem] items-center gap-3 pb-2 font-medium text-text-primary">
            <span role="columnheader">Criado por</span>
            <span role="columnheader">Código do convite</span>
            <span role="columnheader">Usos</span>
            <span role="columnheader">Expira em</span>
            <span />
          </div>
          {items.map((invite) => (
            <div role="row" key={invite.code} className="group/invite grid grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_4rem_minmax(0,1.2fr)_2rem] items-center gap-3 border-b border-border-divider py-3">
              <span role="cell" className="flex min-w-0 items-center gap-2">
                {invite.creator && <Avatar id={invite.creator.id} name={invite.creator.displayName} avatar={invite.creator.avatar} avatarColor={invite.creator.avatarColor} size={24} />}
                <span className="truncate text-text-primary">{invite.creator?.displayName ?? '—'}</span>
              </span>
              <code role="cell" className="select-text truncate font-mono text-text-primary" title={inviteUrl(invite.code)}>{invite.code}</code>
              <span role="cell" className="font-mono text-text-primary">{invite.maxUses ? `${invite.uses}/${invite.maxUses}` : invite.uses}</span>
              <span role="cell" className="truncate font-mono text-text-primary">{invite.expiresAt ? new Date(invite.expiresAt).toLocaleString(LOCALE, { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'}</span>
              <span role="cell" className="flex justify-end">
                <button type="button" aria-label="Revogar" onClick={() => void run(async () => { await revokeInviteLink(invite.code); await load(); })}
                  className="relative grid size-6 place-items-center rounded-full bg-red text-white opacity-0 transition-opacity touch-target focus-ring group-hover/invite:opacity-100 focus-visible:opacity-100 touch-first:opacity-100">
                  <XIcon size={14} weight="fill" />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Bans({ server }: { server: ServerSummary }) {
  const [items, setItems] = useState<{ user: ServerMemberEntry['user']; reason: string }[]>([]);
  const { error, run } = useAction();
  const load = useCallback(() => fetchBans(server.id).then(({ items: next }) => setItems(next)).catch(() => {}), [server.id]);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <SectionTitle>Banimentos</SectionTitle>
      <ErrorLine error={error} />
      {items.length === 0 && <p className="text-label text-text-muted">Ninguém banido.</p>}
      <ul className="flex flex-col divide-y divide-border-divider">
        {items.map((ban) => (
          <li key={ban.user.id} className="flex items-center gap-3 py-3">
            <Avatar id={ban.user.id} name={ban.user.displayName} avatar={ban.user.avatar} avatarColor={ban.user.avatarColor} size={32} />
            <span className="min-w-0 flex-1 truncate text-label">{ban.user.displayName}{ban.reason && <span className="text-text-muted"> — {ban.reason}</span>}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => void run(async () => { await unbanMember(server.id, ban.user.id); await load(); })}>Revogar banimento</Button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ServerSettingsModal({ server, onClose, onOpenProfile }: { server: ServerSummary; onClose: () => void; onOpenProfile: (userId: string) => void }) {
  const state = useRoomState('me');
  const navigate = useNavigate();
  type Tab = SettingsTab & { key: TabKey };
  // Discord's column: the server's own pages, then each group under its heading
  const groupOf: Partial<Record<TabKey, string>> = {
    emojis: 'Expressões', stickers: 'Expressões', soundboard: 'Expressões',
    members: 'Pessoas', roles: 'Pessoas', invites: 'Pessoas',
    auditLog: 'Moderação', bans: 'Moderação',
  };
  const tabs: Tab[] = serverSettingsTabs(server, state.me.userId).map((key, index, keys) => {
    const group = groupOf[key];
    return {
      key, label: TAB_LABEL[key], danger: key === 'delete' || undefined,
      // the heading goes on the first page of its group
      ...(group && groupOf[keys[index - 1]!] !== group ? { group } : {}),
    };
  });
  const [tab, setTab] = useState<TabKey>(tabs[0]!.key);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { error, run } = useAction();

  return (
    <SettingsShell label={`Configurações de ${server.name}`} heading={server.name} tabs={tabs} current={tab} onSelect={(key) => setTab(key as TabKey)} onClose={onClose}>
      {tab === 'overview' && <Overview server={server} />}
      {tab === 'roles' && <Roles server={server} />}
      {tab === 'members' && <Members server={server} onOpenProfile={onOpenProfile} />}
      {tab === 'invites' && <Invites server={server} />}
      {tab === 'bans' && <Bans server={server} />}
      {tab === 'auditLog' && <ServerAuditLog server={server} />}
      {tab === 'emojis' && (
        <>
          <SectionTitle>Emojis</SectionTitle>
          <ServerEmojisPanel serverId={server.id} myUserId={state.me.userId} canUpload={can(server, PERMISSIONS.CREATE_EXPRESSIONS)} canManage={can(server, PERMISSIONS.MANAGE_EXPRESSIONS)} />
        </>
      )}
      {tab === 'stickers' && (
        <>
          <SectionTitle>Figurinhas</SectionTitle>
          <ServerStickersPanel serverId={server.id} myUserId={state.me.userId} canUpload={can(server, PERMISSIONS.CREATE_EXPRESSIONS)} canManage={can(server, PERMISSIONS.MANAGE_EXPRESSIONS)} />
        </>
      )}
      {tab === 'soundboard' && (
        <>
          <SectionTitle>Soundboard</SectionTitle>
          <ServerSoundsPanel serverId={server.id} myUserId={state.me.userId} canUpload={can(server, PERMISSIONS.CREATE_EXPRESSIONS)} canManage={can(server, PERMISSIONS.MANAGE_EXPRESSIONS)} />
        </>
      )}
      {tab === 'delete' && (
        <>
          <SectionTitle>Excluir servidor</SectionTitle>
          <p className="text-label text-text-secondary">{`Excluir ${server.name} apaga todos os canais, mensagens, arquivos e sons dele. Não dá para desfazer.`}</p>
          <ErrorLine error={error} />
          <Button type="button" variant="destructive" className="self-start" onClick={() => setConfirmDelete(true)}>Excluir servidor</Button>
          <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title={`Excluir "${server.name}"`} description="Tem certeza? Isso não pode ser desfeito."
            destructive confirmLabel="Excluir servidor"
            onConfirm={() => void run(async () => { await deleteServer(server.id); onClose(); navigate(ROUTES.home); })} />
        </>
      )}
    </SettingsShell>
  );
}
