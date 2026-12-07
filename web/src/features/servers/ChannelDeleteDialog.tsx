import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import type { ChannelSummary } from '@/shared/types/protocol';
import { deleteChannel } from './serversApi';

export function ChannelDeleteDialog({ channel, onClose, onDeleted }: {
  channel: ChannelSummary; onClose: () => void; onDeleted?: () => void;
}) {
  const { t: translateUi } = useTranslation('servers');
  const name = channel.type === 'text' ? `#${channel.name}` : channel.name;
  return (
    <ConfirmDialog open onOpenChange={(open) => { if (!open) onClose(); }}
      title={translateUi('deleteName', { name })}
      description={translateUi('messagesAndFilesFromNameWillBePermanentlyDeleted', { name })}
      destructive confirmLabel={translateUi('deleteChannel')}
      onConfirmAsync={async () => { await deleteChannel(channel.id); onDeleted?.(); }}
    />
  );
}
