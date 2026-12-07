import { useTranslation } from 'react-i18next';
import { ProfilePreview } from '@/features/profile-preview/ProfilePreview';
import { fetchAdminUserProfile } from './adminApi';
import { useAdminDetail } from './useAdminDetail';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { DetailStatusView, RefreshFailedNotice } from './adminUi';

export function UserProfileSections({ userId }: { userId: string }) {
  const { t: translateUi } = useTranslation('accounts');
  const { data, status, refresh, refreshing, refreshFailed, reload } = useAdminDetail(userId, fetchAdminUserProfile);
  if (!data) {
    return <DetailStatusView status={status} missing={translateUi('profileNotFound')} failed={translateUi('couldNotLoadProfile')} backTo="/admin/users" backLabel={translateUi('backToList')}
      onRetry={reload} skeleton={<AdminSectionsSkeleton sections={2} />} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
      <section aria-label={translateUi('profilePreview')}>
        <ProfilePreview data={data} />
      </section>
    </div>
  );
}
