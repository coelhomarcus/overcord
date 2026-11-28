import { Route, Routes } from 'react-router';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AppModal } from '@/shared/ui/app-modal';

export function AppModals({ onClose, onOpenProfile }: {
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
}) {
  return (
    <AppModal label="Ajustes" size="form" onClose={onClose}>
      <Routes>
        <Route path="/settings/:tab?" element={<SettingsPage onOpenProfile={onOpenProfile} />} />
      </Routes>
    </AppModal>
  );
}
