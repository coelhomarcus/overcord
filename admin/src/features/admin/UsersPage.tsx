import { ClockCounterClockwiseIcon } from '@/shared/ui/icons';
import { useCallback } from 'react';
import { useLocation } from 'react-router';

import { Avatar } from '@/shared/Avatar';
import { buttonVariants } from '@/shared/ui/primitives/button';
import { useUrlSearch } from '@/shared/hooks/useUrlSearch';
import { fetchAdminUsers } from './adminApi';
import type { AdminUserRow } from './adminApi';
import { dayStartIso, formatDateShort, formatWhen, formatWhenShort, nextDayStartIso } from './adminFormat';
import { AdminDateRangeField, AdminListToolbar, AdminSelectField } from './AdminListToolbar';
import { AdminTable, AdminTd, AdminTh, AdminTr, AdminStackedList } from './AdminTable';
import { Badge, ListChrome } from './adminUi';
import { CopyIdButton } from './CopyIdButton';
import { fromList } from './useAdminBack';
import { useAdminList } from './useAdminList';
import { useAdminTableFits } from './useAdminMode';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AppLink } from '@/shared/ui/app-link';
import { AdminStackedSkeleton, AdminTableSkeleton } from './AdminSkeletons';
import { AdminPageTitle } from './AdminSection';
import { plural } from '@/shared/lib/plural';

type StatusFilter = 'all' | 'active' | 'suspended';
type RoleFilter = 'all' | 'admin' | 'user';

const QUERY: QuerySchema<'q' | 'status' | 'role' | 'from' | 'to'> = {
  q: { default: '' },
  status: { default: 'all', allowed: ['all', 'active', 'suspended'] },
  role: { default: 'all', allowed: ['all', 'admin', 'user'] },
  from: { default: '' },
  to: { default: '' },
};

function lastSeenLabel(user: AdminUserRow, onlineLabel: string): string {
  return user.online ? onlineLabel : formatWhenShort(user.lastSeenAt);
}

function RowActions({ user }: { user: AdminUserRow }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      <CopyIdButton id={user.id} label={`Copiar ID de ${user.displayName}`} />
      <AppLink to={`/admin/audit?targetId=${encodeURIComponent(user.id)}`} aria-label={`Ver histórico de ${user.displayName}`} className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}>
        <ClockCounterClockwiseIcon size={16} aria-hidden />
      </AppLink>
    </div>
  );
}

function UserIdentity({ user, from }: { user: AdminUserRow; from: { from: string } }) {
  return (
    <AppLink to={`/admin/users/${user.id}`} state={from} className="flex min-w-0 items-center gap-3 rounded-md focus-ring">
      {/* a list of animated avatars stays still: only the poster frame is downloaded */}
      <Avatar id={user.id} name={user.displayName} avatar={user.avatar} poster={user.avatarPoster} frozen avatarColor={user.avatarColor} size={36} />
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-text-primary">{user.displayName}</span>
        <span className="block truncate text-caption text-text-muted">@{user.username}</span>
      </span>
    </AppLink>
  );
}

export function UsersPage() {
  const { filters, update, clear, active, identity } = useAdminQuery(QUERY);
  const { pathname, search } = useLocation();
  const tableFits = useAdminTableFits();
  const { value: query, setValue: setQuery } = useUrlSearch(filters.q, (q) => update({ q }));
  const status = filters.status as StatusFilter;
  const role = filters.role as RoleFilter;
  const fetchPage = useCallback((cursor: string | null) => fetchAdminUsers({
    q: filters.q,
    status: status === 'all' ? undefined : status,
    role: role === 'all' ? undefined : role,
    from: dayStartIso(filters.from),
    to: nextDayStartIso(filters.to),
  }, cursor), [filters.q, status, role, filters.from, filters.to]);
  const list = useAdminList(fetchPage, identity, (u) => u.id);
  const origin = fromList(pathname, search);

  return (
    <div className="flex flex-col gap-5 @[760px]:gap-6">
      <AdminPageTitle title="Usuários" description="Busque e gerencie as contas da instância." />
      <AdminListToolbar
        search={{ value: query, onChange: setQuery, placeholder: 'Buscar usuários', label: 'Buscar usuários' }}
        filters={(
          <>
            <AdminSelectField<StatusFilter> label="Situação" value={status} onChange={(next) => update({ status: next })}
              options={[{ value: 'all', label: 'Todas' }, { value: 'active', label: 'Ativas' }, { value: 'suspended', label: 'Suspensas' }]} />
            <AdminSelectField<RoleFilter> label="Papel" value={role} onChange={(next) => update({ role: next })}
              options={[{ value: 'all', label: 'Qualquer papel' }, { value: 'admin', label: 'Administradores' }, { value: 'user', label: 'Usuários comuns' }]} />
          </>
        )}
        advanced={(
          <AdminDateRangeField label="Data de criação" from={filters.from} to={filters.to} onChange={({ from, to }) => update({ from, to })} />
        )}
        advancedActive={filters.from !== '' || filters.to !== ''}
        loading={list.status === 'loading'}
        summary={list.status === 'ready' && list.items.length > 0 ? `${list.items.length} ${plural(list.items.length, 'conta carregada', 'contas carregadas')}${list.hasMore ? ' (há mais resultados)' : ''}` : undefined}
        onClear={active ? clear : undefined}
      />
      <ListChrome list={list} empty={{ title: 'Nenhuma conta ainda', description: 'As contas aparecem aqui assim que alguém se cadastrar.' }} onClearFilters={active ? clear : undefined} skeleton={tableFits ? <AdminTableSkeleton columns={6} identity /> : <AdminStackedSkeleton />}>
        {tableFits ? (
          <AdminTable caption="Contas">
            <thead>
              <tr>
                <AdminTh className="min-w-44">Usuários</AdminTh><AdminTh>Situação</AdminTh><AdminTh>Papel</AdminTh><AdminTh>Criada em</AdminTh><AdminTh>Última vez</AdminTh><AdminTh className="w-px text-right">Ações</AdminTh>
              </tr>
            </thead>
            <tbody>
              {list.items.map((u) => (
                <AdminTr key={u.id}>
                  <AdminTd className="w-[34%] max-w-0"><UserIdentity user={u} from={origin} /></AdminTd>
                  <AdminTd><Badge value={u.status} /></AdminTd>
                  <AdminTd><Badge value={u.role} /></AdminTd>
                  <AdminTd className="whitespace-nowrap">{formatDateShort(u.createdAt)}</AdminTd>
                  <AdminTd className="whitespace-nowrap">
                    {u.online
                      ? <span className="inline-flex items-center gap-1.5 font-medium text-green"><span aria-hidden className="size-2 rounded-full bg-green" />Online</span>
                      : lastSeenLabel(u, 'Online')}
                  </AdminTd>
                  <AdminTd><RowActions user={u} /></AdminTd>
                </AdminTr>
              ))}
            </tbody>
          </AdminTable>
        ) : (
          <AdminStackedList>
            {list.items.map((u) => (
              <li key={u.id} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1"><UserIdentity user={u} from={origin} /></div>
                  <RowActions user={u} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <Badge value={u.status} />
                  <Badge value={u.role} />
                  <span>criada em {formatWhen(u.createdAt)}</span>
                  <span>{u.online ? 'Online' : `última vez ${formatWhenShort(u.lastSeenAt)}`}</span>
                </div>
              </li>
            ))}
          </AdminStackedList>
        )}
      </ListChrome>
    </div>
  );
}
