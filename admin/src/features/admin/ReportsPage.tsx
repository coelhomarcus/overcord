import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';
import { useLocation } from 'react-router';
import { categoryLabel } from '@/features/reports/reportCategories';
import { fetchAdminReports } from './adminApi';
import type { AdminReportRow } from './adminApi';
import { reportTargetLabel, formatWhen, formatWhenShort } from './adminFormat';
import { AdminListToolbar, AdminSelectField } from './AdminListToolbar';
import { AdminTable, AdminTd, AdminTh, AdminTr, AdminStackedList } from './AdminTable';
import { Badge, ListChrome } from './adminUi';
import { fromList } from './useAdminBack';
import { useAdminList } from './useAdminList';
import { useAdminTableFits } from './useAdminMode';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AppLink } from '@/shared/ui/app-link';
import { AdminStackedSkeleton, AdminTableSkeleton } from './AdminSkeletons';
import { AdminPageTitle } from './AdminSection';
import { plural } from '@/shared/lib/plural';

type Queue = 'open' | 'reviewing' | 'closed';
type TargetFilter = 'all' | 'user' | 'server' | 'message';

const QUERY: QuerySchema<'status' | 'targetType'> = {
  status: { default: 'open', allowed: ['open', 'reviewing', 'closed'] },
  targetType: { default: 'all', allowed: ['all', 'user', 'server', 'message'] },
};

function ReportLink({ report, from }: { report: AdminReportRow; from: { from: string } }) {
  return (
    <AppLink to={`/admin/reports/${report.id}`} state={from} className="block min-w-0 rounded-md focus-ring">
      <span className="block truncate text-body font-medium text-text-primary">{report.targetLabel || report.targetId}</span>
      <span className="block truncate text-caption text-text-muted">{reportTargetLabel(report.targetType)}</span>
    </AppLink>
  );
}

const assignee = (report: AdminReportRow) => (report.assignee ? `@${report.assignee}` : '-');

export function ReportsPage() {
  const { t: translateUi } = useTranslation('reports');
  const { filters, update, clear, active, identity } = useAdminQuery(QUERY);
  const { pathname, search } = useLocation();
  const tableFits = useAdminTableFits(720);
  const queue = filters.status as Queue;
  const target = filters.targetType as TargetFilter;
  const fetchPage = useCallback((cursor: string | null) => fetchAdminReports({
    status: queue, targetType: target === 'all' ? undefined : target,
  }, cursor), [queue, target]);
  const list = useAdminList(fetchPage, identity, (r) => r.id);
  const origin = fromList(pathname, search);

  return (
    <div className="flex flex-col gap-5 @[760px]:gap-6">
      <AdminPageTitle title={translateUi('reports')} description={translateUi('whatPeopleReportedOpenAComplaintToTakeOverSeeThe')} />
      <AdminListToolbar
        filters={(
          <>
            <AdminSelectField<Queue> label={translateUi('queue')} value={queue} onChange={(next) => update({ status: next })}
              options={[{ value: 'open', label: translateUi('open') }, { value: 'reviewing', label: translateUi('underReview') }, { value: 'closed', label: translateUi('closed') }]} />
            <AdminSelectField<TargetFilter> label={translateUi('targetType')} value={target} onChange={(next) => update({ targetType: next })}
              options={[{ value: 'all', label: translateUi('all') }, { value: 'user', label: translateUi('accounts') }, { value: 'server', label: translateUi('servers') }, { value: 'message', label: translateUi('messages') }]} />
          </>
        )}
        loading={list.status === 'loading'}
        summary={list.status === 'ready' && list.items.length > 0 ? `${list.items.length} ${plural(list.items.length, translateUi('complaintLoaded'), translateUi('chargedComplaints'))}${list.hasMore ? translateUi('thereAreMoreResults') : ''}` : undefined}
        onClear={active ? clear : undefined}
      />
      <ListChrome list={list} empty={{ title: translateUi('noComplaintOpened'), description: translateUi('allInGoodTimeNewReportsComeIn') }} onClearFilters={active ? clear : undefined} skeleton={tableFits ? <AdminTableSkeleton columns={5} /> : <AdminStackedSkeleton />}>
        {tableFits ? (
          <AdminTable caption={translateUi('reports')}>
            <thead>
              <tr>
                <AdminTh className="min-w-52">{translateUi('target')}</AdminTh><AdminTh>{translateUi('category')}</AdminTh><AdminTh>{translateUi('status')}</AdminTh><AdminTh>{translateUi('responsible')}</AdminTh><AdminTh>{translateUi('receivedOn')}</AdminTh>
              </tr>
            </thead>
            <tbody>
              {list.items.map((r) => (
                <AdminTr key={r.id}>
                  <AdminTd className="max-w-0 w-[34%]"><ReportLink report={r} from={origin} /></AdminTd>
                  <AdminTd>{categoryLabel(r.category)}</AdminTd>
                  <AdminTd><Badge value={r.status} /></AdminTd>
                  <AdminTd className="max-w-40 truncate">{assignee(r)}</AdminTd>
                  <AdminTd className="whitespace-nowrap">{formatWhenShort(r.createdAt)}</AdminTd>
                </AdminTr>
              ))}
            </tbody>
          </AdminTable>
        ) : (
          <AdminStackedList>
            {list.items.map((r) => (
              <li key={r.id} className="flex flex-col gap-2">
                <ReportLink report={r} from={origin} />
                <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <Badge value={r.status} />
                  <span>{categoryLabel(r.category)}</span>
                  <span>{translateUi('responsibleValue1', { value1: assignee(r) })}</span>
                  <span>{formatWhen(r.createdAt)}</span>
                </div>
              </li>
            ))}
          </AdminStackedList>
        )}
      </ListChrome>
    </div>
  );
}
