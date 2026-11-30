import { useCallback } from 'react';
import { useLocation } from 'react-router';
import { FEEDBACK_STATUS_TEXT, feedbackCategoryLabel } from '@/features/feedback/feedbackText';
import { fetchAdminFeedbackList } from './adminApi';
import type { AdminFeedbackRow, FeedbackStatus } from './adminApi';
import { formatWhen, formatWhenShort } from './adminFormat';
import { AdminListToolbar, AdminSelectField } from './AdminListToolbar';
import { AdminTable, AdminTd, AdminTh, AdminTr, AdminStackedList } from './AdminTable';
import { Badge, ListChrome } from './adminUi';
import { fromList } from './useAdminBack';
import { useAdminList } from './useAdminList';
import { useAdminTableFits } from './useAdminMode';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AppLink } from '@/shared/ui/app-link';
import { Avatar } from '@/shared/Avatar';
import { AdminStackedSkeleton, AdminTableSkeleton } from './AdminSkeletons';
import { AdminPageTitle } from './AdminSection';
import { plural } from '@/shared/lib/plural';

type StatusFilter = 'all' | FeedbackStatus;
type CategoryFilter = 'all' | 'idea' | 'problem' | 'other';

const QUERY: QuerySchema<'status' | 'category'> = {
  status: { default: 'open', allowed: ['all', 'open', 'reviewing', 'approved', 'declined'] },
  category: { default: 'all', allowed: ['all', 'idea', 'problem', 'other'] },
};

function FeedbackLink({ item, from }: { item: AdminFeedbackRow; from: { from: string } }) {
  return (
    <AppLink to={`/admin/feedback/${item.id}`} state={from} className="flex min-w-0 items-center gap-3 rounded-md focus-ring">
      <Avatar id={item.authorId} name={item.author ?? '?'} avatar="" size={36} className="flex-none" />
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-text-primary">{item.title}</span>
        <span className="block truncate text-caption text-text-muted">{item.author ? `@${item.author}` : 'conta apagada'}</span>
      </span>
    </AppLink>
  );
}

const answered = (item: AdminFeedbackRow) => (item.answered ? 'Respondido' : 'Sem resposta');

export function FeedbackPage() {
  const { filters, update, clear, active, identity } = useAdminQuery(QUERY);
  const { pathname, search } = useLocation();
  const tableFits = useAdminTableFits(720);
  const status = filters.status as StatusFilter;
  const category = filters.category as CategoryFilter;
  const fetchPage = useCallback((cursor: string | null) => fetchAdminFeedbackList({
    status: status === 'all' ? undefined : status, category: category === 'all' ? undefined : category,
  }, cursor), [status, category]);
  const list = useAdminList(fetchPage, identity, (item) => item.id);
  const origin = fromList(pathname, search);

  return (
    <div className="flex flex-col gap-5 @[760px]:gap-6">
      <AdminPageTitle title="Feedback" description="Ideias, problemas e sugestões que as pessoas mandaram. Abra um para mudar a situação e responder: quem enviou vê a resposta no app." />
      <AdminListToolbar
        filters={(
          <>
            <AdminSelectField<StatusFilter> label="Situação" value={status} onChange={(next) => update({ status: next })}
              options={[
                { value: 'open', label: 'Novos' }, { value: 'reviewing', label: 'Em análise' }, { value: 'approved', label: 'Aprovados' },
                { value: 'declined', label: 'Recusados' }, { value: 'all', label: 'Todos' },
              ]} />
            <AdminSelectField<CategoryFilter> label="Tipo" value={category} onChange={(next) => update({ category: next })}
              options={[{ value: 'all', label: 'Todos' }, { value: 'idea', label: 'Ideias' }, { value: 'problem', label: 'Problemas' }, { value: 'other', label: 'Outros' }]} />
          </>
        )}
        loading={list.status === 'loading'}
        summary={list.status === 'ready' && list.items.length > 0 ? `${list.items.length} ${plural(list.items.length, 'feedback carregado', 'feedbacks carregados')}${list.hasMore ? ' (há mais resultados)' : ''}` : undefined}
        onClear={active ? clear : undefined}
      />
      <ListChrome list={list} empty={{ title: 'Nenhum feedback novo', description: 'Tudo em dia. O que as pessoas enviarem aparece aqui.' }} onClearFilters={active ? clear : undefined} skeleton={tableFits ? <AdminTableSkeleton columns={5} /> : <AdminStackedSkeleton />}>
        {tableFits ? (
          <AdminTable caption="Feedback">
            <thead>
              <tr>
                <AdminTh className="min-w-52">Feedback</AdminTh><AdminTh>Tipo</AdminTh><AdminTh>Situação</AdminTh><AdminTh>Resposta</AdminTh><AdminTh>Recebido em</AdminTh>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <AdminTr key={item.id}>
                  <AdminTd className="max-w-0 w-[38%]"><FeedbackLink item={item} from={origin} /></AdminTd>
                  <AdminTd>{feedbackCategoryLabel(item.category)}</AdminTd>
                  <AdminTd><Badge value={item.status} label={FEEDBACK_STATUS_TEXT[item.status]} /></AdminTd>
                  <AdminTd>{answered(item)}</AdminTd>
                  <AdminTd className="whitespace-nowrap">{formatWhenShort(item.createdAt)}</AdminTd>
                </AdminTr>
              ))}
            </tbody>
          </AdminTable>
        ) : (
          <AdminStackedList>
            {list.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2">
                <FeedbackLink item={item} from={origin} />
                <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <Badge value={item.status} label={FEEDBACK_STATUS_TEXT[item.status]} />
                  <span>{feedbackCategoryLabel(item.category)}</span>
                  <span>{answered(item)}</span>
                  <span>{formatWhen(item.createdAt)}</span>
                </div>
              </li>
            ))}
          </AdminStackedList>
        )}
      </ListChrome>
    </div>
  );
}
