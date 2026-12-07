import { useTranslation } from 'react-i18next';
import { LanguageSelect } from '@/shared/i18n/LanguageSelect';
import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { useElementWidth } from '@/shared/hooks/useElementWidth';
import { cn } from '@/shared/lib/utils';
import { CaretRightIcon, SignOutIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { AdminBrand } from './AdminBrand';
import { AdminMobileNavigation, AdminNavigation } from './AdminNavigation';
import { ADMIN_PATH, sectionForPath } from './adminCatalog';
import { consumeScrollRestore, invalidateAdminLists } from './adminListCache';
import type { AdminIdentity } from './adminSessionApi';
import { useAdminLayout } from './useAdminLayout';
import type { AdminOutletContext } from './useAdminMode';

export function AdminLayout({ viewer, onSignOut, signingOut, signOutFailed }: {
  viewer: AdminIdentity;
  onSignOut: () => void;
  signingOut: boolean;
  signOutFailed: boolean;
}) {
  const { t } = useTranslation('navigation');
  const areaRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const contentWidth = useElementWidth(contentRef);
  const firstRender = useRef(true);
  const { pathname } = useLocation();
  // Only mount the drawer at narrow widths so resizing closes its focus trap.
  const wide = useAdminLayout(areaRef) === 'wide';
  const section = sectionForPath(pathname);
  const detail = /^\/admin\/[^/]+\/[^/]+\/?$/.test(pathname);
  const label = t(section?.id ?? 'heading');

  useEffect(() => invalidateAdminLists, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (consumeScrollRestore()) return;
    scrollerRef.current?.scrollTo?.({ top: 0 });
  }, [pathname]);

  const signOut = (
    <Button type="button" variant="outline" size="icon" className="size-10 rounded-xl text-text-secondary" aria-label={t('signOut')} title={t('signOut')} disabled={signingOut} onClick={onSignOut}>
      <SignOutIcon aria-hidden className="size-4.5" />
    </Button>
  );

  const account = (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border-default bg-bg-control py-1.5 pr-3.5 pl-1.5">
      <span aria-hidden className="relative hidden shrink-0 min-[440px]:flex">
        <Avatar id={viewer.id} name={viewer.username} avatar={viewer.avatar ?? ''} avatarColor={viewer.avatarColor} size={wide ? 30 : 26} />
        <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-bg-control bg-green" />
      </span>
      <span className="hidden min-w-0 flex-1 flex-col min-[360px]:flex">
        <span className="truncate text-label leading-tight font-medium text-text-strong" title={`@${viewer.username}`}>@{viewer.username}</span>
        {wide && <span className="truncate text-caption leading-tight text-text-muted">{t('administrator')}</span>}
      </span>
    </div>
  );

  // The frame clips and the scroller is positioned: an absolutely placed element inside a page (a
  // screen-reader-only label in a table, a popup anchor) would otherwise take #root, the fixed
  // box around the app, as its containing block and stretch #root's own scroll past the panel.
  return (
    <div ref={areaRef} className="relative flex h-full min-h-0 min-w-0 overflow-hidden bg-surface-app">
      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <aside className="admin-sidebar hidden w-66 shrink-0 flex-col min-[960px]:flex">
          <Link to={ADMIN_PATH} className="mx-5 mt-6 mb-5 flex min-h-10 shrink-0 items-center rounded-md px-1 focus-ring"><AdminBrand /></Link>
          <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-6"><AdminNavigation /></div>
        </aside>
        <div className="admin-well flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="admin-topbar flex min-h-14 shrink-0 items-center justify-between gap-3 px-3 min-[960px]:hidden">
            <div className="flex shrink-0 items-center gap-1.5">
              {!wide && <AdminMobileNavigation />}
              <Link to={ADMIN_PATH} className="rounded-md focus-ring"><AdminBrand /></Link>
            </div>
            {!wide && <div className="flex min-w-0 flex-wrap items-center justify-end gap-2"><LanguageSelect size="sm" />{account}{signOut}</div>}
          </header>
          {signOutFailed && <ErrorBanner className="m-4">{t('signOutFailed')}</ErrorBanner>}
          <main ref={scrollerRef} aria-label={label} className="@container relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain select-text [scrollbar-gutter:stable]">
            {wide && (
              <div className={cn('mx-auto flex w-full items-center justify-between gap-4 px-4 pt-5 @[640px]:px-7', detail ? 'max-w-[1080px]' : 'max-w-[1480px]')}>
                <p className="flex min-w-0 items-center gap-2 text-label text-text-muted">
                  <span>{t('heading')}</span>
                  <CaretRightIcon size={14} aria-hidden className="flex-none text-text-faint" />
                  <span className="truncate font-medium text-text-strong">{label}</span>
                </p>
                <div className="flex flex-none items-center gap-2"><LanguageSelect size="sm" />{account}{signOut}</div>
              </div>
            )}
            <div className={cn(
              'mx-auto w-full min-w-0 px-4 pt-7 pb-12 @[640px]:px-7',
              wide && '@[1024px]:pt-8',
              detail ? 'max-w-[1080px]' : 'max-w-[1480px]',
            )}>
              <div ref={contentRef} className="@container flex min-w-0 flex-col gap-5 @[760px]:gap-6">
                <Outlet context={{ contentWidth, scroller: scrollerRef } satisfies AdminOutletContext} />
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
