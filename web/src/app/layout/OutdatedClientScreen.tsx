import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/primitives/button';

/** Shown when the server refuses this build's protocol (`client_outdated`).
 * Nothing else can work until the page is reloaded onto the new build, and
 * retrying the connection would only get the same answer. */
export function OutdatedClientScreen() {
  const { t: translateUi } = useTranslation('appUi');
  return (
    <div className="flex min-h-full items-center justify-center bg-bg-primary p-4">
      <div role="alert" className="flex w-full max-w-100 flex-col gap-3.5 rounded-xl bg-bg-floating p-6">
        <h1 className="text-display font-bold text-text-primary">{translateUi('thereIsANewVersionOfOvercord')}</h1>
        <p className="text-body text-text-secondary">
          {translateUi('overcordHasBeenUpdatedAndThisTabIsStillInThe')}
        </p>
        <Button type="button" size="lg" onClick={() => location.reload()}>{translateUi('updatePage')}</Button>
      </div>
    </div>
  );
}
