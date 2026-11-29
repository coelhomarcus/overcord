import { useState } from 'react';
import { NavLink } from 'react-router';
import { MenuIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/shared/ui/primitives/dialog';
import { ADMIN_GROUPS, adminSectionPath } from './adminCatalog';

export function AdminNavigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação do Admin" className="flex min-w-0 flex-col gap-4">
      {ADMIN_GROUPS.map((group, index) => (
        <div key={group.label ?? 'overview'}>
          {index > 0 && <hr aria-hidden className="mx-3.5 mb-4 border-border-default" />}
          {group.label && <p className="mb-1.5 px-3.5 text-caption font-medium text-text-muted">{group.label}</p>}
          <ul className="grid gap-1">
            {group.sections.map((section) => {
              const Icon = section.icon;
              return (
                <li key={section.id}>
                  <NavLink to={adminSectionPath(section)} end={section.id === 'overview'} onClick={onNavigate} className="admin-nav-link focus-ring">
                    <span className="admin-nav-icon"><Icon size={20} aria-hidden /></span>
                    <span className="min-w-0 leading-snug wrap-anywhere">{section.label}</span>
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
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon" aria-label="Abrir navegação" />}>
        <MenuIcon aria-hidden />
      </DialogTrigger>
      <DialogContent className="admin-nav-drawer">
        <DialogTitle className="mb-5 px-3 pr-10">Administração</DialogTitle>
        <AdminNavigation onNavigate={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
