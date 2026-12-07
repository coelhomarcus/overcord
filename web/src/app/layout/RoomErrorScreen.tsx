import { useTranslation } from 'react-i18next';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { Button } from '@/shared/ui/primitives/button';

export function RoomErrorScreen({ message }: { message: string }) {
  const { t: translateUi } = useTranslation('appUi');
  return (
    <div className="flex min-h-full items-center justify-center bg-bg-primary p-4">
      <div className="flex w-full max-w-100 flex-col gap-3.5 rounded-xl bg-bg-floating p-6">
        <h1 className="text-display font-bold text-text-primary">{translateUi('couldNotGetIn')}</h1>
        <ErrorBanner>{message}</ErrorBanner>
        <Button type="button" size="lg" onClick={() => location.reload()}>{translateUi('tryAgain')}</Button>
      </div>
    </div>
  );
}
