import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/primitives/button';
import { OvercordMark } from '@/shared/ui/OvercordMark';

export function LoadingScreen({ reconnecting = false, onRetry }: { reconnecting?: boolean; onRetry?: () => void }) {
  const { t: translateUi } = useTranslation('appUi');
  return (
    <div className="flex min-h-full items-center justify-center bg-bg-primary">
      <div className="flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-3 select-none">
          <OvercordMark className="h-auto w-28 flex-none text-logo" />
          <span className="text-display font-bold tracking-tight text-text-primary">Overcord</span>
        </div>
        <div className="relative h-1 w-40 overflow-hidden rounded-full bg-bg-secondary">
          <div className="animate-sweep absolute inset-y-0 w-1/3 rounded-full bg-primary" />
        </div>
        {reconnecting && (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="text-label text-text-muted">{translateUi('waitingForConnectionToTheServer')}</p>
            <Button type="button" variant="outline" size="lg" onClick={onRetry} className="min-h-11">
              {translateUi('tryReconnectingNow')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
