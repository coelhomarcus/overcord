import { InfoIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/primitives/dialog';
import { useOptionalRoomSelector } from '@/state/RoomContext';
import { TurboIcon } from './TurboIcon';
import { TurboPlanOptions } from './TurboPlanOptions';
import { TurboWordmark } from './TurboWordmark';
import { chooseTurboPlan, closeTurboCheckout, useTurboCheckout } from './turboCheckout';
import { TURBO_COMING_SOON, TURBO_PAYMENT_SOON, TURBO_PLANS, formatBrl } from './turboText';

/** The one checkout of the app, opened by openTurboCheckout() from the Turbo page and the upsell: pick
 * how to pay and see the total. Payment arrives with Mercado Pago (OVERCORD-187); until then the last
 * step says "Em breve". */
export function TurboCheckoutHost() {
  const { open, plan } = useTurboCheckout();
  // a fullscreen call hides everything outside it: an upsell opened there leads here
  const fullscreenElement = useOptionalRoomSelector((room) => room.fullscreenElement) ?? null;
  const chosen = TURBO_PLANS[plan];
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) closeTurboCheckout(); }}>
      <DialogContent container={fullscreenElement ?? undefined} className="gap-0 overflow-hidden bg-bg-modal p-0 shadow-popover sm:max-w-md">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(70%_100%_at_50%_0%,color-mix(in_oklch,var(--color-turbo-from)_35%,transparent),transparent)]" />
        <div className="relative flex flex-col gap-5 px-6 pt-6 pb-5">
          <DialogTitle className="text-heading font-bold text-text-strong">Finalização</DialogTitle>
          <div className="flex items-center gap-2 text-text-strong">
            <TurboIcon size={26} trigger="hover" />
            <TurboWordmark />
          </div>
          <TurboPlanOptions value={plan} onChange={chooseTurboPlan} tone="surface" />
          <div className="flex flex-col gap-3 border-t border-border-divider pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-body text-text-secondary">Total</span>
              <span className="text-text-strong">
                <span className="text-display font-bold tabular-nums">{formatBrl(chosen.cents)}</span>
                <span className="text-body text-text-muted">{` / ${chosen.per}`}</span>
              </span>
            </div>
            <p className="flex items-start gap-2 text-caption text-text-secondary">
              <InfoIcon aria-hidden size={16} weight="fill" className="mt-px flex-none text-yellow" />
              {chosen.terms}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-border-divider bg-surface-raised px-6 py-4">
          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="quiet" onClick={closeTurboCheckout}>Voltar</Button>
            {/* the payment arrives with Mercado Pago (OVERCORD-187): until then nothing can be bought */}
            <Button type="button" size="lg" disabled className="turbo-fill border-0 px-6 text-white">{TURBO_COMING_SOON}</Button>
          </div>
          <DialogDescription className="text-caption text-text-muted">{TURBO_PAYMENT_SOON}</DialogDescription>
        </div>
      </DialogContent>
    </Dialog>
  );
}
