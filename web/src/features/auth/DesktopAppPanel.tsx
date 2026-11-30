import { WindowsLogoIcon } from '@/shared/ui/icons';
import type { DesktopAppOffer } from './useDesktopAppOffer';

/** The row under the login form that links to the Windows installer. Only on a screen wide enough for
 * a computer; a phone has no use for a Windows installer. */
export function DesktopAppPanel({ offer }: { offer: Exclude<DesktopAppOffer, null> }) {
  return (
    <aside aria-labelledby="desktopAppTitle" className="mt-6 hidden items-center gap-3 rounded-2xl border border-border-subtle bg-surface-app p-3 md:flex">
      <span aria-hidden className="grid size-11 flex-none place-items-center rounded-xl bg-[linear-gradient(135deg,#2b99e7,#1365ad)] text-white shadow-[0_6px_14px_-6px_rgb(19_101_173/0.8)]">
        <WindowsLogoIcon size={22} weight="fill" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="desktopAppTitle" className="text-label font-bold text-text-strong">Baixe o app para Windows</h2>
        <p className="text-caption text-text-muted">
          {offer === 'loading' ? 'Notificações mesmo com a janela fechada.' : `Versão ${offer.version} · notificações mesmo com a janela fechada.`}
        </p>
      </div>
      {offer === 'loading' ? (
        // keeps the link's place, so the row does not jump when the release arrives
        <span aria-hidden className="h-9 w-20 flex-none" />
      ) : (
        <a
          href={offer.installer}
          download
          aria-label="Baixar para Windows"
          className="flex h-9 flex-none items-center rounded-lg border border-border-control bg-surface-panel px-3.5 text-label font-semibold text-link transition-colors hover:bg-bg-control focus-ring"
        >
          Baixar
        </a>
      )}
    </aside>
  );
}
