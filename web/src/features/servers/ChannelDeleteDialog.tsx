import { ConfirmDialog } from '@/shared/ConfirmDialog';
import type { ChannelSummary } from '@/shared/types/protocol';
import { deleteChannel } from './serversApi';

export function ChannelDeleteDialog({ channel, onClose, onDeleted }: {
  channel: ChannelSummary; onClose: () => void; onDeleted?: () => void;
}) {
  const name = channel.type === 'text' ? `#${channel.name}` : channel.name;
  return (
    <ConfirmDialog open onOpenChange={(open) => { if (!open) onClose(); }}
      title={`Excluir ${name}`}
      description={`As mensagens e os arquivos de ${name} serão apagados permanentemente.`}
      destructive confirmLabel="Excluir canal"
      onConfirmAsync={async () => { await deleteChannel(channel.id); onDeleted?.(); }}
    />
  );
}
