import { TrashIcon, UploadSimpleIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { Avatar } from '@/shared/Avatar';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { Button } from '@/shared/ui/primitives/button';
import { cn } from '@/shared/lib/utils';
import { deleteServerEmoji, describeEmojiError, EMOJI_NAME_RE, emojiImageUrl, renameServerEmoji } from './serverEmojisApi';
import { requestEmojiUpload } from './emojiUploadRequest';
import type { ServerEmoji } from './serverEmojisApi';
import { useServerEmojis } from './useServerEmojis';
import { plural } from '@/shared/lib/plural';

interface ServerEmojisPanelProps {
  serverId: string;
  myUserId: string | null;
  /** CREATE_EXPRESSIONS: may add emojis */
  canUpload: boolean;
  /** MANAGE_EXPRESSIONS: may rename and remove anyone's */
  canManage: boolean;
}

const slotsText = (free: number, max: number) => plural(free, `${free} espaço livre de ${max}`, `${free} espaços livres de ${max}`);

/** The server's emojis, as a page of its settings, Discord-style: upload
 * (crop first), the name edited in place, remove. */
export function ServerEmojisPanel({ serverId, myUserId, canUpload, canManage }: ServerEmojisPanelProps) {
  const { status, emojis, limits, reload } = useServerEmojis(serverId);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServerEmoji | null>(null);

  const still = emojis.filter((e) => !e.animated);
  const animated = emojis.filter((e) => e.animated);
  const full = still.length >= limits.static && animated.length >= limits.animated;
  const canEdit = (emoji: ServerEmoji) => canManage || (!!myUserId && emoji.uploader?.id === myUserId);

  async function handleDelete() {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    setError(null);
    try {
      await deleteServerEmoji(serverId, target.id);
      await reload();
    } catch (err) {
      setError(describeEmojiError(err, 'Não foi possível remover o emoji.'));
    }
  }

  async function rename(emoji: ServerEmoji, name: string): Promise<boolean> {
    setError(null);
    try {
      await renameServerEmoji(serverId, emoji.id, name);
      await reload();
      return true;
    } catch (err) {
      setError(describeEmojiError(err, 'Não foi possível renomear o emoji.'));
      return false;
    }
  }

  const section = (title: string, list: ServerEmoji[], max: number) => (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-baseline justify-between gap-2 px-1 text-label font-semibold text-text-primary">
        {title}
        <span className="text-caption font-medium text-text-muted">{slotsText(Math.max(0, max - list.length), max)}</span>
      </h3>
      {list.length > 0 ? (
        <div role="table" aria-label={title} className="flex flex-col">
          <div role="row" className="grid select-none grid-cols-[3rem_minmax(0,1fr)_minmax(0,0.8fr)_2.5rem] items-center gap-3 border-b border-border px-1.5 pb-2 text-caption font-medium text-text-muted">
            <span role="columnheader">Imagem</span>
            <span role="columnheader">Nome</span>
            <span role="columnheader">Enviado por</span>
            <span role="columnheader" />
          </div>
          {list.map((emoji) => (
            <div key={emoji.id} role="row" className="grid grid-cols-[3rem_minmax(0,1fr)_minmax(0,0.8fr)_2.5rem] items-center gap-3 border-b border-border px-1.5 py-2 last:border-b-0">
              <span role="cell"><img src={emojiImageUrl(emoji.id)} alt={`:${emoji.name}:`} className="size-8 object-contain" draggable={false} /></span>
              <span role="cell" className="min-w-0">
                {canEdit(emoji)
                  ? <EmojiNameField key={emoji.name} emoji={emoji} onRename={rename} />
                  : <span title={`:${emoji.name}:`} className="block truncate text-label font-medium">:{emoji.name}:</span>}
              </span>
              <span role="cell" className="flex min-w-0 items-center gap-2">
                {emoji.uploader ? (
                  <>
                    <Avatar id={emoji.uploader.id} name={emoji.uploader.displayName} avatar={emoji.uploader.avatar} avatarColor={emoji.uploader.avatarColor} size={24} />
                    <span className="truncate text-label text-text-secondary">{emoji.uploader.displayName}</span>
                  </>
                ) : <span className="truncate text-label text-text-muted">Conta excluída</span>}
              </span>
              <span role="cell" className="flex justify-end">
                {canEdit(emoji) && (
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remover ${emoji.name}`} onClick={() => setDeleteTarget(emoji)} className="text-text-muted hover:bg-red/10 hover:text-red-text">
                    <TrashIcon size={15} />
                  </Button>
                )}
              </span>
            </div>
          ))}
        </div>
      ) : <p className="px-1 py-3 text-label text-text-muted">Nenhum emoji ainda.</p>}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 px-1">
        <p className="text-label text-text-secondary">Emojis que qualquer membro do servidor pode usar em mensagens e reações, aqui e em qualquer outro lugar do Overcord. A imagem é recortada num quadrado e guardada em 128 px; GIFs continuam animados.</p>
        <p className="text-caption text-text-muted">Nomes: de 2 a 32 letras minúsculas, números ou _.</p>
        {canUpload && (
          <Button type="button" onClick={() => { setError(null); requestEmojiUpload(serverId, new Set(emojis.map((e) => e.name))); }} disabled={status !== 'ready' || full} className="gap-2 self-start">
            <UploadSimpleIcon size={16} />
            Enviar emoji
          </Button>
        )}
      </div>

      {error && <p role="alert" className="px-1 text-label text-red-text">{error}</p>}

      {status === 'ready' && (
        <>
          {section('Emojis', still, limits.static)}
          {section('Emojis animados', animated, limits.animated)}
        </>
      )}
      {(status === 'loading' || status === 'idle') && <p className="py-6 text-center text-caption text-text-muted">Carregando emojis…</p>}
      {status === 'error' && (
        <div className="flex flex-col items-center gap-2 py-6">
          <p className="text-caption text-text-muted">Não foi possível carregar os emojis.</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => void reload()}>Tentar de novo</Button>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}
        title="Remover emoji?"
        description={`O :${deleteTarget?.name ?? ''}: sai do servidor. Nas mensagens antigas, ele passa a aparecer como texto.`}
        confirmLabel="Remover"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

/** The name, edited in place: saved on Enter or when the field loses focus,
 * put back on Escape or when the server refuses it. */
function EmojiNameField({ emoji, onRename }: { emoji: ServerEmoji; onRename: (emoji: ServerEmoji, name: string) => Promise<boolean> }) {
  const [value, setValue] = useState(emoji.name);
  const [saving, setSaving] = useState(false);
  const valid = EMOJI_NAME_RE.test(value);

  async function commit() {
    if (value === emoji.name || saving) return;
    if (!valid) { setValue(emoji.name); return; }
    setSaving(true);
    const ok = await onRename(emoji, value);
    setSaving(false);
    if (!ok) setValue(emoji.name);
  }

  return (
    <input
      value={value}
      title={value}
      aria-label={`Nome do emoji ${emoji.name}`}
      aria-invalid={!valid || undefined}
      maxLength={32}
      disabled={saving}
      onChange={(event) => setValue(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
      onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
        if (event.key === 'Escape') { event.preventDefault(); setValue(emoji.name); }
      }}
      className={cn(
        'h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-label font-medium text-ellipsis outline-none hover:border-border-field focus:border-border-accent focus:bg-bg-textarea',
        !valid && 'border-red focus:border-red',
      )}
    />
  );
}
