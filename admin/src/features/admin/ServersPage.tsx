import { useTranslation } from 'react-i18next';
import { ClockCounterClockwiseIcon } from '@/shared/ui/icons';
import { useCallback } from 'react';
import { useLocation } from 'react-router';

import { ServerIcon } from '@/shared/ui/ServerIcon';
import { buttonVariants } from '@/shared/ui/primitives/button';
import { useUrlSearch } from '@/shared/hooks/useUrlSearch';
import { fetchAdminServers } from './adminApi';
import type { AdminServerRow } from './adminApi';
import { formatDateShort, formatWhen } from './adminFormat';
import { AdminListToolbar, AdminSelectField } from './AdminListToolbar';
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

type StatusFilter = 'all' | 'active' | 'suspended' | 'orphan';

const QUERY: QuerySchema<'q' | 'filter'> = {
  q: { default: '' },
  filter: { default: 'all', allowed: ['all', 'active', 'suspended', 'orphan'] },
};

function RowActions({ server }: { server: AdminServerRow }) {
  const { t: translateUi } = useTranslation('community');
  const name = server.name || translateUi('value1Unnamed', { value1: translateUi('server').toLowerCase() });
  return (
    <div className="flex items-center justify-end gap-0.5">
      <CopyIdButton id={server.id} label={translateUi('copyNameId', { name })} />
      <AppLink to={`/admin/audit?targetId=${encodeURIComponent(server.id)}`} aria-label={translateUi('seeNameHistory', { name })} className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}>
        <ClockCounterClockwiseIcon size={16} aria-hidden />
      </AppLink>
    </div>
  );
}

function ServerIdentity({ server, from }: { server: AdminServerRow; from: { from: string } }) {
  const { t: translateUi } = useTranslation('community');
  return (
    <AppLink to={`/admin/servers/${server.id}`} state={from} className="flex min-w-0 items-center gap-3 rounded-md focus-ring">
      <ServerIcon id={server.id} name={server.name} icon={server.icon} size={36} active />
      <span className="block min-w-0 truncate text-body font-medium text-text-primary">{server.name || translateUi('value1Unnamed', { value1: translateUi('server').toLowerCase() })}</span>
    </AppLink>
  );
}

/** A server with no owner is a condition, not a status: it gets its own mark so it can't be mistaken for a suspension. */
function Owner({ server }: { server: AdminServerRow }) {
  const { t: translateCommunityText } = useTranslation('community');
  if (!server.ownerId) return <span className="inline-flex rounded-sm bg-yellow/15 px-1.5 py-0.5 text-micro font-medium text-yellow">{translateCommunityText('noOwner')}</span>;
  return <AppLink to={`/admin/users/${server.ownerId}`} className="block max-w-full truncate text-text-secondary hover:underline">@{server.ownerUsername}</AppLink>;
}

export function ServersPage() {
  const { t: translateUi } = useTranslation('community');
  const { filters, update, clear, active, identity } = useAdminQuery(QUERY);
  const { pathname, search } = useLocation();
  const tableFits = useAdminTableFits(840);
  const { value: query, setValue: setQuery } = useUrlSearch(filters.q, (q) => update({ q }));
  const filter = filters.filter as StatusFilter;
  const fetchPage = useCallback((cursor: string | null) => fetchAdminServers({
    q: filters.q, status: filter === 'active' || filter === 'suspended' ? filter : undefined, orphan: filter === 'orphan',
  }, cursor), [filters.q, filter]);
  const list = useAdminList(fetchPage, identity, (g) => g.id);
  const origin = fromList(pathname, search);

  return (
    <div className="flex flex-col gap-5 @[760px]:gap-6">
      <AdminPageTitle title={translateUi('servers')} description={translateUi('allServersOfTheInstanceWithOwnerMembersAndSituation')} />
      <AdminListToolbar
        search={{ value: query, onChange: setQuery, placeholder: translateUi('searchByNameOrId'), label: translateUi('searchServers') }}
        filters={(
          <AdminSelectField<StatusFilter> label={translateUi('status2')} value={filter} onChange={(next) => update({ filter: next })}
            options={[{ value: 'all', label: translateUi('all') }, { value: 'active', label: translateUi('active') }, { value: 'suspended', label: translateUi('suspended') }, { value: 'orphan', label: translateUi('noOwner') }]} />
        )}
        loading={list.status === 'loading'}
        summary={list.status === 'ready' && list.items.length > 0 ? `${list.items.length} ${plural(list.items.length, translateUi('serverLoaded'), translateUi('serversLoaded'))}${list.hasMore ? translateUi('thereAreMoreResults') : ''}` : undefined}
        onClear={active ? clear : undefined}
      />
      <ListChrome list={list} empty={{ title: translateUi('noServerYet'), description: translateUi('theServersCreatedInOvercordAppearHere') }} onClearFilters={active ? clear : undefined} skeleton={tableFits ? <AdminTableSkeleton columns={7} identity /> : <AdminStackedSkeleton />}>
        {tableFits ? (
          <AdminTable caption={translateUi('servers')}>
            <thead>
              <tr>
                <AdminTh className="min-w-52">{translateUi('servers')}</AdminTh><AdminTh>{translateUi('status')}</AdminTh><AdminTh>{translateUi('owner2')}</AdminTh><AdminTh>{translateUi('members')}</AdminTh><AdminTh>{translateUi('channels')}</AdminTh><AdminTh>{translateUi('createdIn2')}</AdminTh><AdminTh className="text-right">{translateUi('actions')}</AdminTh>
              </tr>
            </thead>
            <tbody>
              {list.items.map((g) => (
                <AdminTr key={g.id}>
                  <AdminTd className="max-w-0 w-[34%]"><ServerIdentity server={g} from={origin} /></AdminTd>
                  <AdminTd><Badge value={g.status} /></AdminTd>
                  <AdminTd className="max-w-40"><Owner server={g} /></AdminTd>
                  <AdminTd>{g.memberCount}</AdminTd>
                  <AdminTd>{g.channelCount}</AdminTd>
                  <AdminTd className="whitespace-nowrap">{formatDateShort(g.createdAt)}</AdminTd>
                  <AdminTd><RowActions server={g} /></AdminTd>
                </AdminTr>
              ))}
            </tbody>
          </AdminTable>
        ) : (
          <AdminStackedList>
            {list.items.map((g) => (
              <li key={g.id} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1"><ServerIdentity server={g} from={origin} /></div>
                  <RowActions server={g} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <Badge value={g.status} />
                  <Owner server={g} />
                  <span>{g.memberCount} {plural(g.memberCount, translateUi('member'), translateUi('members2'))}</span>
                  <span>{translateUi('createdIn3')} {formatWhen(g.createdAt)}</span>
                </div>
              </li>
            ))}
          </AdminStackedList>
        )}
      </ListChrome>
    </div>
  );
}
