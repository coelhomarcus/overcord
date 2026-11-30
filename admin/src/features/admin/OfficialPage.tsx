import { useEffect, useId, useRef, useState } from 'react';
import { PencilSimpleIcon } from '@/shared/ui/icons';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { plural } from '@/shared/lib/plural';
import { LOCALE } from '@/shared/lib/locale';
import {
  createOfficialAccount, fetchOfficial, sendAnnouncement, updateOfficialAccount, uploadOfficialAvatar, uploadOfficialBanner,
  type Announcement, type OfficialAccount,
} from './adminApi';
import { AdminPageTitle, AdminSection } from './AdminSection';
import { describeAdminError } from './adminErrors';
import { formatWhen } from './adminFormat';
import { AdminTextLink, Badge, DetailStatusView, RefreshFailedNotice } from './adminUi';
import { OfficialComposer } from './OfficialComposer';
import { OfficialBannerEditor } from './OfficialBannerEditor';
import { cropParam } from './bannerCrop';
import { colorFor } from '@/shared/Avatar';
import { OfficialDmPreview, OfficialMessage, OfficialTag } from '@/features/messages/OfficialDmPreview';
import { useNow } from '@/shared/hooks/useNow';
import { useAdminDetail } from './useAdminDetail';
import { AdminDetailSkeleton } from './AdminSkeletons';

// the server's limits (config MAX_CHAT_LEN, MAX_DISPLAY_NAME_LEN, MAX_PROFILE_BIO_LEN)
const MAX_ANNOUNCEMENT = 2000;
const MAX_DISPLAY_NAME = 32;
const MAX_BIO = 300;
const AVATAR_TYPES = 'image/png,image/jpeg,image/gif,image/webp';
// while an announcement is still going out, the page re-reads its progress
const PROGRESS_POLL_MS = 3000;

const count = new Intl.NumberFormat(LOCALE);
const loadOfficial = () => fetchOfficial();

/** Overcord's own account: who it is, and the announcements it sends to everyone as a DM. */
export function OfficialPage() {
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail('official', loadOfficial);
  const sending = !!data?.announcements.some((a) => !a.finishedAt);

  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => void refresh(), PROGRESS_POLL_MS);
    return () => window.clearInterval(timer);
  }, [sending, refresh]);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTitle title="Conta oficial" description="A conta do Overcord que fala com todo mundo. Cada anúncio chega na DM de cada conta ativa com o selo OFICIAL, e ninguém responde por ali." />
      {!data ? (
        <DetailStatusView status={status} missing="Não encontrado." failed="Não foi possível carregar a conta oficial." backTo="/admin" backLabel="Voltar" onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />
      ) : (
        <>
          {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
          {data.account ? (
            <>
              <IdentityCard account={data.account} onSaved={() => void refresh()} />
              <AnnounceSection account={data.account} onSend={(text) => mutate(() => sendAnnouncement(text))} />
              <HistorySection account={data.account} announcements={data.announcements} />
            </>
          ) : (
            <CreateSection onCreate={(input) => mutate(() => createOfficialAccount(input))} />
          )}
        </>
      )}
    </div>
  );
}

/** Who the account is, at a glance: its editing waits behind a button, since it rarely changes. */
function IdentityCard({ account, onSaved }: { account: OfficialAccount; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-label="Perfil" className="admin-panel overflow-hidden">
      {/* a strip of the 16:9 banner, centred; the whole of it is in Editar perfil */}
      <div aria-hidden className="h-24 bg-cover bg-center @[640px]:h-28"
        style={account.banner ? { backgroundImage: `url("${account.banner}")` } : { background: colorFor(account.id, account.avatarColor) }} />
      <div className="admin-card-inset flex flex-wrap items-end gap-x-5 gap-y-4 pt-0">
        <span className="-mt-9 shrink-0 rounded-full ring-4 ring-surface-panel">
          <Avatar id={account.id} name={account.displayName} avatar={account.avatar} avatarColor={account.avatarColor} size={72} />
        </span>
        <div className="min-w-0 flex-1 basis-56 pt-3">
          <p className="app-preview flex min-w-0 items-center gap-2">
            <span className="truncate text-title font-semibold text-text-strong">{account.displayName}</span>
            <OfficialTag size="md" />
          </p>
          <p className="mt-0.5 text-label text-text-muted">@{account.username}</p>
          {account.bio && <p className="mt-1.5 line-clamp-2 max-w-prose text-label text-text-secondary">{account.bio}</p>}
        </div>
        <div className="flex flex-none flex-wrap items-center gap-2">
          <AdminTextLink to={`/admin/users/${account.id}`} className="mr-2">Abrir em Usuários</AdminTextLink>
          <Button type="button" variant="outline" onClick={() => setEditing(true)}>
            <PencilSimpleIcon size={16} aria-hidden />
            Editar perfil
          </Button>
        </div>
      </div>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-[calc(100%-2rem)] gap-0 bg-bg-modal p-0 shadow-popover sm:max-w-lg">
          <DialogHeader className="border-b border-border-divider px-6 py-5 pr-12">
            <DialogTitle className="text-title font-bold text-text-strong">Editar perfil</DialogTitle>
            <DialogDescription className="text-label text-text-secondary">Como a conta aparece para todo mundo. As mudanças chegam na hora para quem está online.</DialogDescription>
          </DialogHeader>
          <ProfileForm key={account.id} account={account} onSaved={onSaved} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CreateSection({ onCreate }: { onCreate: (input: { username: string; displayName: string }) => Promise<void> }) {
  const [username, setUsername] = useState('overcord');
  const [displayName, setDisplayName] = useState('Overcord');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy || !username.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onCreate({ username: username.trim(), displayName: displayName.trim() });
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminSection title="Criar a conta oficial" description="Existe só uma. Depois de criada, você muda o nome, a foto e a descrição aqui mesmo.">
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <div className="grid gap-4 @[560px]:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-label text-text-muted">
            Nome de usuário
            <Input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} autoComplete="off" spellCheck={false} disabled={busy} className="border-border bg-fill-subtle" />
          </label>
          <label className="flex flex-col gap-1.5 text-label text-text-muted">
            Nome de exibição
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={MAX_DISPLAY_NAME} disabled={busy} className="border-border bg-fill-subtle" />
          </label>
        </div>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !username.trim()}>{busy ? 'Criando…' : 'Criar conta oficial'}</Button>
        </div>
      </form>
    </AdminSection>
  );
}

/** Kept apart from the page's data: a refresh while typing never throws a draft away (keyed by the account). */
function ProfileForm({ account, onSaved }: { account: OfficialAccount; onSaved: () => void }) {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [bio, setBio] = useState(account.bio);
  const [avatar, setAvatar] = useState(account.avatar);
  const [banner, setBanner] = useState(account.banner ?? '');
  const [busy, setBusy] = useState<'save' | 'photo' | 'banner' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [baseline, setBaseline] = useState({ displayName: account.displayName, bio: account.bio });
  const changed = displayName.trim() !== baseline.displayName || bio.trim() !== baseline.bio;

  /** Whether it went through: a failure keeps the picked banner on screen to try again. */
  async function run(kind: 'save' | 'photo' | 'banner', action: () => Promise<{ account: OfficialAccount }>): Promise<boolean> {
    setBusy(kind);
    setError(null);
    setSaved(false);
    try {
      const { account: next } = await action();
      setAvatar(next.avatar);
      setBanner(next.banner ?? '');
      if (kind === 'save') {
        setBaseline({ displayName: next.displayName, bio: next.bio });
        setDisplayName(next.displayName);
        setBio(next.bio);
        setSaved(true);
      }
      onSaved();
      return true;
    } catch (err) {
      setError(describeAdminError(err));
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex max-h-[calc(100dvh-12rem)] flex-col gap-5 overflow-y-auto px-6 py-5">
      <OfficialBannerEditor id={account.id} banner={banner} avatarColor={account.avatarColor} busy={busy !== null}
        onUpload={(file, crop) => run('banner', () => uploadOfficialBanner(file, cropParam(crop)))}
        onRemove={() => void run('banner', () => updateOfficialAccount({ banner: '' }))} />
      <div className="flex flex-wrap items-center gap-4">
        <Avatar id={account.id} name={displayName || account.username} avatar={avatar} avatarColor={account.avatarColor} size={72} />
        <div className="flex flex-col gap-2">
          <p className="text-label text-text-muted">{`@${account.username}`}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={busy !== null} onClick={() => fileRef.current?.click()}>
              {busy === 'photo' ? 'Enviando…' : avatar ? 'Trocar foto' : 'Enviar foto'}
            </Button>
            {avatar && (
              <Button type="button" size="sm" variant="ghost" disabled={busy !== null} onClick={() => void run('photo', () => updateOfficialAccount({ avatar: '' }))}>Remover foto</Button>
            )}
          </div>
          <p className="text-caption text-text-muted">Uma imagem quadrada (PNG, JPEG, GIF ou WebP, até 12 MB).</p>
          <input ref={fileRef} type="file" accept={AVATAR_TYPES} hidden onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void run('photo', () => uploadOfficialAvatar(file));
          }} />
        </div>
      </div>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); if (changed) void run('save', () => updateOfficialAccount({ displayName: displayName.trim(), bio: bio.trim() })); }}>
        <label className="flex flex-col gap-1.5 text-label text-text-muted">
          Nome de exibição
          <Input value={displayName} onChange={(e) => { setDisplayName(e.target.value); setSaved(false); }} maxLength={MAX_DISPLAY_NAME} disabled={busy !== null} className="border-border bg-fill-subtle" />
        </label>
        <label className="flex flex-col gap-1.5 text-label text-text-muted">
          Sobre
          <Textarea value={bio} onChange={(e) => { setBio(e.target.value); setSaved(false); }} maxLength={MAX_BIO} rows={3} disabled={busy !== null}
            placeholder="Ex.: A conta oficial do Overcord. Novidades e avisos chegam por aqui." className="resize-none border-border bg-fill-subtle" />
        </label>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
        <div className="flex items-center justify-end gap-3">
          {saved && !changed && <span role="status" className="text-label text-green">Perfil salvo.</span>}
          <Button type="submit" disabled={!changed || busy !== null}>{busy === 'save' ? 'Salvando…' : 'Salvar perfil'}</Button>
        </div>
      </form>
    </div>
  );
}

function AnnounceSection({ account, onSend }: { account: OfficialAccount; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const fieldId = useId();
  const now = new Date(useNow());
  const trimmed = text.trim();

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await onSend(trimmed);
      setText('');
      setSent(true);
      setConfirming(false);
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={`${fieldId}-title`} className="grid min-w-0 items-start gap-5 @[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
      <div className="admin-panel flex min-w-0 flex-col">
        <header className="admin-card-inset pb-0">
          <h2 id={`${fieldId}-title`} className="text-[1.0625rem] leading-snug font-medium tracking-[-0.01em] text-text-strong">Novo anúncio</h2>
          <p className="mt-0.5 max-w-prose text-caption text-text-muted">{`Uma mensagem de ${account.displayName} na DM de cada conta ativa, com notificação. Não dá para desfazer depois de enviado.`}</p>
        </header>
        <form className="admin-card-inset flex flex-col gap-3 pt-4" onSubmit={(event) => { event.preventDefault(); if (trimmed) { setError(null); setConfirming(true); } }}>
          <label htmlFor={fieldId} className="sr-only">Mensagem</label>
          <OfficialComposer id={fieldId} value={text} onChange={(next) => { setText(next); setSent(false); }} maxLength={MAX_ANNOUNCEMENT} footer={(
            <>
              <span className="text-caption tabular-nums text-text-faint">{text.length}/{MAX_ANNOUNCEMENT}</span>
              <div className="flex items-center gap-3">
                {sent && !trimmed && <span role="status" className="text-label text-green">Anúncio a caminho. Acompanhe a entrega abaixo.</span>}
                <Button type="submit" disabled={!trimmed}>Enviar para todos</Button>
              </div>
            </>
          )} />
        </form>
      </div>
      <div className="flex min-w-0 flex-col gap-2.5 @[1000px]:sticky @[1000px]:top-6">
        <p className="px-1 text-caption font-medium text-text-muted">Como as pessoas veem</p>
        <OfficialDmPreview account={account} text={text} at={now} />
      </div>
      <Dialog open={confirming} onOpenChange={(open) => { if (!open && !busy) setConfirming(false); }}>
        <DialogContent showCloseButton={!busy} className="max-w-[calc(100%-2rem)] gap-0 bg-bg-modal p-0 shadow-popover sm:max-w-lg">
          <DialogHeader className="border-b border-border-divider px-6 py-5 pr-12">
            <DialogTitle className="text-title font-bold text-text-strong">Enviar para todos?</DialogTitle>
            <DialogDescription className="text-label text-text-secondary">Cada conta ativa recebe esta mensagem na DM com {account.displayName}, com notificação. Não dá para apagar o envio depois.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 px-6 py-4">
            <div className="app-preview max-h-72 overflow-y-auto rounded-lg border border-border-default bg-surface-panel py-3">
              <OfficialMessage account={account} text={trimmed} at={now} />
            </div>
            {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          </div>
          <DialogFooter className="border-t border-border-divider bg-surface-raised px-6 py-4">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancelar</Button>
            <Button type="button" disabled={busy} onClick={() => void send()}>{busy ? 'Enviando…' : 'Enviar agora'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Every announcement as people got it, with how far its delivery has gone. */
function HistorySection({ account, announcements }: { account: OfficialAccount; announcements: Announcement[] }) {
  return (
    <AdminSection title="Anúncios enviados" description="Os mais recentes primeiro, com quantas contas já receberam.">
      {announcements.length === 0 ? (
        <EmptyState size="compact" title="Nenhum anúncio ainda" description="O que você enviar aparece aqui." />
      ) : (
        <ul className="flex flex-col divide-y divide-border-divider">
          {announcements.map((a) => (
            <li key={a.id} className="grid min-w-0 gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0 @[760px]:grid-cols-[minmax(0,1fr)_15rem]">
              <div className="app-preview min-w-0 rounded-lg bg-surface-panel py-2.5">
                <OfficialMessage account={account} text={a.text} at={new Date(a.createdAt)} />
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {a.finishedAt ? <Badge value="resolved" label="Entregue" /> : <Badge value="reviewing" label="Enviando" />}
                  <span className="text-caption text-text-muted">{formatWhen(a.createdAt)}</span>
                </div>
                {/* how far the delivery went, not a capacity: it fills green and never turns red */}
                <div aria-hidden className="h-2 overflow-hidden rounded-[4px] bg-chart-rest">
                  <div className="admin-hatch h-full rounded-[4px] bg-accent-primary" style={{ width: `${a.audienceCount > 0 ? Math.min(100, (a.deliveredCount / a.audienceCount) * 100) : 100}%` }} />
                </div>
                <p className="text-caption text-text-muted tabular-nums">
                  {`${count.format(a.deliveredCount)} de ${count.format(a.audienceCount)} ${plural(a.audienceCount, 'conta recebeu', 'contas receberam')}`}
                </p>
                <p className="text-caption text-text-faint">{`por ${a.author ? `@${a.author}` : 'conta apagada'}`}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  );
}
