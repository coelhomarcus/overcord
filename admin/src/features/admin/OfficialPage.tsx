import { useEffect, useRef, useState } from 'react';
import { MegaphoneIcon } from '@/shared/ui/icons';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { plural } from '@/shared/lib/plural';
import { LOCALE } from '@/shared/lib/locale';
import {
  createOfficialAccount, fetchOfficial, sendAnnouncement, updateOfficialAccount, uploadOfficialAvatar,
  type Announcement, type OfficialAccount,
} from './adminApi';
import { AdminPageTitle, AdminSection } from './AdminSection';
import { describeAdminError } from './adminErrors';
import { formatWhen } from './adminFormat';
import { AdminTextLink, Badge, DetailStatusView, RefreshFailedNotice } from './adminUi';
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
      <AdminPageTitle title="Conta oficial" description="A conta do Overcord que fala com todo mundo, como a do sistema no Discord. Ninguém entra nela nem responde; as mensagens chegam na DM de cada pessoa com o selo OFICIAL." />
      {!data ? (
        <DetailStatusView status={status} missing="Não encontrado." failed="Não foi possível carregar a conta oficial." backTo="/admin" backLabel="Voltar" onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />
      ) : (
        <>
          {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
          {data.account ? (
            <>
              <ProfileSection key={data.account.id} account={data.account} onSaved={() => void refresh()} />
              <AnnounceSection account={data.account} onSend={(text) => mutate(() => sendAnnouncement(text))} />
              <HistorySection announcements={data.announcements} />
            </>
          ) : (
            <CreateSection onCreate={(input) => mutate(() => createOfficialAccount(input))} />
          )}
        </>
      )}
    </div>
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
function ProfileSection({ account, onSaved }: { account: OfficialAccount; onSaved: () => void }) {
  const [displayName, setDisplayName] = useState(account.displayName);
  const [bio, setBio] = useState(account.bio);
  const [avatar, setAvatar] = useState(account.avatar);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [baseline, setBaseline] = useState({ displayName: account.displayName, bio: account.bio });
  const changed = displayName.trim() !== baseline.displayName || bio.trim() !== baseline.bio;

  async function run(kind: 'save' | 'photo', action: () => Promise<{ account: OfficialAccount }>) {
    setBusy(kind);
    setError(null);
    setSaved(false);
    try {
      const { account: next } = await action();
      setAvatar(next.avatar);
      if (kind === 'save') {
        setBaseline({ displayName: next.displayName, bio: next.bio });
        setDisplayName(next.displayName);
        setBio(next.bio);
        setSaved(true);
      }
      onSaved();
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <AdminSection title="Perfil" description="Como a conta aparece para todo mundo. As mudanças chegam na hora para quem está online." actions={<AdminTextLink to={`/admin/users/${account.id}`}>Abrir em Usuários</AdminTextLink>}>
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
    </AdminSection>
  );
}

function AnnounceSection({ account, onSend }: { account: OfficialAccount; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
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
    <AdminSection title="Enviar anúncio" description={`Uma mensagem de ${account.displayName} na DM de cada conta ativa, com notificação. Aceita a mesma formatação do chat (negrito, links, listas). Não dá para desfazer depois de enviado.`}>
      <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); if (trimmed) { setError(null); setConfirming(true); } }}>
        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1.5 text-label text-text-muted">
            Mensagem
            <Textarea value={text} onChange={(e) => { setText(e.target.value); setSent(false); }} maxLength={MAX_ANNOUNCEMENT} rows={6}
              placeholder="Ex.: **Novidade!** Agora dá para mandar feedback direto pelo app." className="resize-y border-border bg-fill-subtle" />
          </label>
          <span className="self-end text-caption tabular-nums text-text-muted">{text.length}/{MAX_ANNOUNCEMENT}</span>
        </div>
        <div className="flex items-center justify-end gap-3">
          {sent && !trimmed && <span role="status" className="text-label text-green">Anúncio a caminho. Acompanhe a entrega abaixo.</span>}
          <Button type="submit" disabled={!trimmed}>Enviar para todos</Button>
        </div>
      </form>
      <Dialog open={confirming} onOpenChange={(open) => { if (!open && !busy) setConfirming(false); }}>
        <DialogContent showCloseButton={!busy} className="max-w-[calc(100%-2rem)] gap-0 bg-bg-modal p-0 shadow-popover sm:max-w-md">
          <DialogHeader className="border-b border-border-divider px-6 py-5 pr-12">
            <DialogTitle className="text-title font-bold text-text-strong">Enviar para todos?</DialogTitle>
            <DialogDescription className="text-label text-text-secondary">Cada conta ativa recebe esta mensagem na DM com {account.displayName}, com notificação. Não dá para apagar o envio depois.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 px-6 py-4">
            <p className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-fill-inset p-3 text-label text-text-primary">{trimmed}</p>
            {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          </div>
          <DialogFooter className="border-t border-border-divider bg-surface-raised px-6 py-4">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancelar</Button>
            <Button type="button" disabled={busy} onClick={() => void send()}>{busy ? 'Enviando…' : 'Enviar agora'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminSection>
  );
}

function HistorySection({ announcements }: { announcements: Announcement[] }) {
  return (
    <AdminSection title="Anúncios enviados" description="Os mais recentes primeiro, com quantas contas já receberam.">
      {announcements.length === 0 ? (
        <EmptyState size="compact" title="Nenhum anúncio ainda" description="O que você enviar aparece aqui." />
      ) : (
        <ul className="flex flex-col divide-y divide-border-divider">
          {announcements.map((a) => (
            <li key={a.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-caption text-text-muted">
                  <MegaphoneIcon size={16} aria-hidden />
                  {`${formatWhen(a.createdAt)} · por ${a.author ? `@${a.author}` : 'conta apagada'}`}
                </span>
                {a.finishedAt
                  ? <Badge value="resolved" label="Entregue" />
                  : <Badge value="reviewing" label="Enviando" />}
              </div>
              <p className="line-clamp-4 whitespace-pre-wrap break-words text-label text-text-primary">{a.text}</p>
              <p className="text-caption text-text-muted tabular-nums">
                {`${count.format(a.deliveredCount)} de ${count.format(a.audienceCount)} ${plural(a.audienceCount, 'conta recebeu', 'contas receberam')}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  );
}
