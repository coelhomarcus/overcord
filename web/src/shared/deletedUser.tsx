import { Avatar } from './Avatar';

/** How a deleted account reads everywhere: its messages (the server stores
 * the same name), replies to it and a DM with it. */
export const DELETED_USER_NAME = 'Usuário apagado';

/** The placeholder a deleted account's messages already draw, so its DM
 * matches what is inside it. */
export function DeletedUserAvatar({ size, className }: { size: number; className?: string }) {
  return <Avatar id={DELETED_USER_NAME} name={DELETED_USER_NAME} avatar="" avatarColor={null} size={size} className={className} />;
}
