import { useTranslation } from 'react-i18next';
import { useId } from 'react';
import { useNavigate } from 'react-router';
import { ROUTES } from '@/shared/lib/routes';
import { CheckIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/primitives/dialog';
import { cn } from '@/shared/lib/utils';
import { useOptionalRoomSelector } from '@/state/RoomContext';
import { TurboIcon } from './TurboIcon';
import { TurboWordmark } from './TurboWordmark';
import { closeTurboUpsell, useTurboUpsell } from './turboUpsell';
import { useTurbo } from './useTurbo';
import { useTurboSizes } from './useAttachmentLimit';
import { PERK_ICON, formatTurboEnd } from './turboPerks';
import {
  TURBO_NAME, getTurboRequest, getTurboWhy, getTurboWhyTitle, turboHeadline, turboPerks,
  type TurboFeature,
} from './turboText';

/** The one upsell of the app, opened by openTurboUpsell() from any locked spot. */
export function TurboUpsellHost() {
  const { open, feature } = useTurboUpsell();
  // a fullscreen call hides everything outside it: the locked options inside it open the upsell there
  const fullscreenElement = useOptionalRoomSelector((room) => room.fullscreenElement) ?? null;
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) closeTurboUpsell(); }}>
      <DialogContent container={fullscreenElement ?? undefined} className="gap-0 bg-bg-modal p-0 shadow-popover sm:max-w-md">
        <TurboUpsell feature={feature} />
      </DialogContent>
    </Dialog>
  );
}

function TurboUpsell({ feature }: { feature: TurboFeature }) {
  const { t: translateUi } = useTranslation('turbo');
  const turbo = useTurbo();
  const sizes = useTurboSizes();
  const navigate = useNavigate();
  const whyId = useId();
  const headline = turbo.active
    ? { title: translateUi('yoursValue1IsActive', { value1: TURBO_NAME }), body: turbo.until ? translateUi('untilValue1EnjoyEverythingHeReleases', { value1: formatTurboEnd(turbo.until) }) : '' }
    : turboHeadline(feature, sizes);
  return (
    <>
      <div data-kubai-trigger className="turbo-card relative flex flex-col items-start gap-4 px-6 pt-7 pb-6 text-white">
        <span className="flex items-center gap-2">
          <TurboIcon size={26} onColor />
          <TurboWordmark />
        </span>
        <div className="flex flex-col gap-1 pr-6">
          <DialogTitle className="text-title leading-tight font-bold text-white">{headline.title}</DialogTitle>
          <DialogDescription className="text-label text-white/85">{headline.body}</DialogDescription>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-6 py-5">
        <ul className="flex flex-col gap-3" aria-label={translateUi('whatValue1Unlocks', { value1: TURBO_NAME })}>
          {turboPerks(sizes).map((perk) => {
            const Icon = PERK_ICON[perk.feature];
            const highlighted = !turbo.active && perk.feature === feature;
            return (
              <li key={perk.feature} className={cn('flex items-start gap-3 rounded-lg', highlighted && 'turbo-border -mx-2 px-2 py-2 [--turbo-surface:var(--color-bg-modal)]')}>
                <span aria-hidden className="mt-0.5 flex size-8 flex-none items-center justify-center rounded-lg bg-fill-hover text-turbo-text">
                  <Icon size={18} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-label font-semibold text-text-strong">{perk.title}</span>
                  <span className="text-caption text-text-muted">{perk.detail}</span>
                </span>
                {turbo.active && <CheckIcon aria-label={translateUi('unlocked')} size={16} weight="fill" className="mt-1 ml-auto flex-none text-green" />}
              </li>
            );
          })}
        </ul>

        {!turbo.active && (
          <section aria-labelledby={whyId} className="rounded-lg bg-fill-subtle px-4 py-3">
            <h3 id={whyId} className="text-label font-semibold text-text-strong">{getTurboWhyTitle(translateUi)}</h3>
            <p className="mt-1 text-caption text-text-secondary">{getTurboWhy(translateUi)}</p>
          </section>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border-divider bg-surface-raised px-6 py-4">
        {turbo.active ? (
          <Button type="button" variant="secondary" className="self-end" onClick={closeTurboUpsell}>{translateUi('close')}</Button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-body font-semibold text-text-strong">{getTurboRequest(translateUi)}</span>
            <Button type="button" variant="quiet" onClick={() => { closeTurboUpsell(); navigate(ROUTES.turbo); }}>{translateUi('learnMore')}</Button>
          </div>
        )}
      </div>
    </>
  );
}
