import { useTranslation } from 'react-i18next';
import { PencilSimpleIcon, SpeakerHighIcon, TrashIcon, UploadSimpleIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { Avatar } from '@/shared/Avatar';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { Button } from '@/shared/ui/primitives/button';
import { logger } from '@/shared/lib/logger';
import { SoundEditorDialog } from './SoundEditorDialog';
import { deleteServerSound, describeSoundboardError } from './soundboardApi';
import type { ServerSound } from './soundboardApi';
import { playServerSound } from './soundPlayback';
import { useServerSounds } from './useServerSounds';
import { Emoji } from '@/features/emoji/Emoji';
import { plural } from '@/shared/lib/plural';

const log = logger.child({ component: 'soundboard' });

interface ServerSoundsPanelProps {
  serverId: string;
  myUserId: string | null;
  /** CREATE_EXPRESSIONS: may add sounds */
  canUpload: boolean;
  /** MANAGE_EXPRESSIONS: may edit and remove anyone's */
  canManage: boolean;
}

/** The server's soundboard, as a page of its settings: what's there, who
 * sent it, and — for whoever sent it or manages expressions — edit and remove. */
export function ServerSoundsPanel({ serverId, myUserId, canUpload, canManage }: ServerSoundsPanelProps) {
  const { t: translateUi } = useTranslation('soundboard');
  const { status, sounds, maxSounds, reload } = useServerSounds(serverId);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ServerSound | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServerSound | null>(null);
  const [error, setError] = useState<string | null>(null);

  const free = Math.max(0, maxSounds - sounds.length);
  const canEdit = (sound: ServerSound) => canManage || (!!myUserId && sound.uploader?.id === myUserId);

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(sound: ServerSound) {
    setEditing(sound);
    setEditorOpen(true);
  }

  function preview(sound: ServerSound) {
    playServerSound(serverId, sound.id, sound.volume).catch((err: unknown) => {
      log.warn('could not preview sound', { soundId: sound.id, err: err instanceof Error ? err.message : String(err) });
    });
  }

  async function handleDelete() {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target) return;
    setError(null);
    try {
      await deleteServerSound(serverId, target.id);
      await reload();
    } catch (err) {
      setError(describeSoundboardError(err, translateUi('unableToRemoveSound')));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 px-1">
        <p className="text-label text-text-secondary">{translateUi('soundsThatTheMembersOfTheServerCanPlayDuringCalls')}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {canUpload ? (
            <Button type="button" onClick={openCreate} disabled={status !== 'ready' || free === 0} className="gap-2">
              <UploadSimpleIcon size={16} />
              {translateUi('sendSound')}
            </Button>
          ) : <span />}
          {status === 'ready' && (
            <span className="select-none text-caption font-medium text-text-muted">{plural(free, translateUi('freeFreeSpaceMaxsounds', { free, maxSounds }), translateUi('freeFreeSpacesMaxsounds', { free, maxSounds }), translateUi('noFreeSpaceFromMaxsounds', { maxSounds }))}</span>
          )}
        </div>
      </div>

      {error && <p role="alert" className="px-1 text-label text-red-text">{error}</p>}

      {status === 'ready' && sounds.length > 0 && (
        <div role="table" className="flex flex-col">
          <div role="row" className="grid select-none grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.8fr)_4rem] items-center gap-3 border-b border-border px-1.5 pb-2 text-caption font-medium text-text-muted">
            <span role="columnheader">Emoji</span>
            <span role="columnheader">{translateUi('name')}</span>
            <span role="columnheader">{translateUi('sentBy')}</span>
            <span role="columnheader" />
          </div>
          {sounds.map((sound) => (
            <div key={sound.id} role="row" className="group grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.8fr)_4rem] items-center gap-3 border-b border-border px-1.5 py-2.5 last:border-b-0">
              {/* off-scale: an emoji glyph, sized like the icon it stands in for */}
              <span role="cell" className="text-[24px] leading-none">{sound.emoji ? <Emoji emoji={sound.emoji} /> : <SpeakerHighIcon size={22} className="text-text-muted" />}</span>
              <span role="cell" className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-label font-medium">{sound.name}</span>
                <Button type="button" variant="ghost" size="icon-xs" aria-label={translateUi('listenName', { name: sound.name })} onClick={() => preview(sound)} className="flex-none text-text-muted hover:text-text-primary">
                  <SpeakerHighIcon size={15} />
                </Button>
              </span>
              <span role="cell" className="flex min-w-0 items-center gap-2">
                {sound.uploader ? (
                  <>
                    <Avatar id={sound.uploader.id} name={sound.uploader.displayName} avatar={sound.uploader.avatar} avatarColor={sound.uploader.avatarColor} size={24} />
                    <span className="truncate text-label text-text-secondary">{sound.uploader.displayName}</span>
                  </>
                ) : (
                  <span className="truncate text-label text-text-muted">{translateUi('accountDeleted')}</span>
                )}
              </span>
              <span role="cell" className="flex justify-end gap-0.5">
                {canEdit(sound) && (
                  <>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={translateUi('editName', { name: sound.name })} onClick={() => openEdit(sound)} className="text-text-muted hover:text-text-primary">
                      <PencilSimpleIcon size={15} />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={translateUi('removeName', { name: sound.name })} onClick={() => setDeleteTarget(sound)} className="text-text-muted hover:bg-red/10 hover:text-red-text">
                      <TrashIcon size={15} />
                    </Button>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {status === 'ready' && sounds.length === 0 && (
        <p className="py-10 text-center text-label text-text-muted">{translateUi('noSoundYet')}</p>
      )}
      {(status === 'loading' || status === 'idle') && (
        <p className="py-6 text-center text-caption text-text-muted">{translateUi('loadingSounds')}</p>
      )}
      {status === 'error' && (
        <div className="flex flex-col items-center gap-2 py-6">
          <p className="text-caption text-text-muted">{translateUi('couldNotLoadSounds')}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => void reload()}>{translateUi('tryAgain')}</Button>
        </div>
      )}

      <SoundEditorDialog
        serverId={serverId}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        sound={editing}
        onSaved={() => void reload()}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}
        title={translateUi('removeSound')}
        description={translateUi('value1WillComeOutOfTheServerSoundsForEveryone', { value1: deleteTarget?.name ?? '' })}
        confirmLabel={translateUi('remove')}
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
