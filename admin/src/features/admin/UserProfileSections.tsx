import { ProfilePreview } from '@/features/profile-preview/ProfilePreview';
import { fetchAdminUserProfile } from './adminApi';
import { useAdminDetail } from './useAdminDetail';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { DetailStatusView, RefreshFailedNotice } from './adminUi';

export function UserProfileSections({ userId }: { userId: string }) {
  const { data, status, refresh, refreshing, refreshFailed, reload } = useAdminDetail(userId, fetchAdminUserProfile);
  if (!data) {
    return <DetailStatusView status={status} missing="Perfil não encontrado." failed="Não foi possível carregar o perfil." backTo="/admin/users" backLabel="Voltar à lista"
      onRetry={reload} skeleton={<AdminSectionsSkeleton sections={2} />} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
      <section aria-label="Prévia do perfil">
        <ProfilePreview data={data} />
      </section>
    </div>
  );
}
