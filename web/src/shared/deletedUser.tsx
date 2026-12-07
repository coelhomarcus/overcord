import { useTranslation } from 'react-i18next';
import { Avatar } from './Avatar';

/** The placeholder a deleted account's messages already draw, so its DM
 * matches what is inside it. */
export function DeletedUserAvatar({ size, className }: { size: number; className?: string }) {
  const { t } = useTranslation('sharedUi');
  return <Avatar id="deleted-user" name={t('deletedUser')} avatar="" avatarColor={null} size={size} className={className} />;
}
