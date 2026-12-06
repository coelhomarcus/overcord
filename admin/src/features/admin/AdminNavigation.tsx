import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { MenuIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shared/ui/primitives/dialog';
import { ADMIN_GROUPS, adminSectionPath } from './adminCatalog';

export function AdminNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation('navigation');
  return (
    <nav aria-label={t('navigation')} className="flex min-w-0 flex-col gap-4">
      {ADMIN_GROUPS.map((group, index) => (
        <div key={group.labelKey ?? 'overview'}>
          {index > 0 && <hr aria-hidden className="mx-3.5 mb-4 border-border-default" />}
          {group.labelKey && <p className="mb-1.5 px-3.5 text-caption font-medium text-text-muted">{t(group.labelKey)}</p>}
          <ul className="grid gap-1">
            {group.sections.map((section) => {
              const Icon = section.icon;
              return (
                <li key={section.id}>
                  <NavLink to={adminSectionPath(section)} end={section.id === 'overview'} onClick={onNavigate} className="admin-nav-link focus-ring">
                    <span className="admin-nav-icon"><Icon size={20} aria-hidden /></span>
                    <span className="min-w-0 truncate">{t(section.id)}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminMobileNavigation() {
  const { t } = useTranslation('navigation');
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon" aria-label={t('openNavigation')} />}>
        <MenuIcon aria-hidden />
      </DialogTrigger>
      <DialogContent className="admin-nav-drawer">
        <DialogTitle className="mb-5 px-3 pr-10">{t('heading')}</DialogTitle>
        <AdminNavigation onNavigate={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
