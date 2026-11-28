import { ChecksIcon, UserIcon, XIcon } from '@/shared/ui/icons';
import { NotificationMenuItems } from '@/features/notifications/NotificationMenuItems';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/shared/ui/primitives/dropdown-menu';
import { useRoom } from '@/state/RoomContext';

export function DirectMenuItems({ id, onOpenProfile, onClose }: {
  id: string; onOpenProfile?: () => void; onClose: () => void;
}) {
  const { unreadByConversation, unreadStartByConversation, markConversationRead } = useRoom('unreadByConversation', 'unreadStartByConversation', 'markConversationRead');
  return (
    <>
      {onOpenProfile && (
        <>
          <DropdownMenuItem onClick={onOpenProfile}><UserIcon size={16} />Ver perfil</DropdownMenuItem>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuItem disabled={!unreadByConversation.get(id) && !unreadStartByConversation.has(id)} onClick={() => markConversationRead(id)}>
        <ChecksIcon size={16} />Marcar como lida
      </DropdownMenuItem>
      <NotificationMenuItems target={{ scope: 'conversation', id, serverId: null }} />
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={onClose}><XIcon size={16} />Fechar conversa</DropdownMenuItem>
    </>
  );
}
