import { useCallback } from 'react';
import { useLocation } from 'react-router';
import { SUPPORT_STATUS_TEXT, supportCategoryLabel } from '@/features/support/supportText';
import { fetchAdminSupportList } from './adminApi';
import type { AdminSupportRow, SupportStatus } from './adminApi';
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

type StatusFilter = 'all' | SupportStatus;
type CategoryFilter = 'all' | 'question' | 'problem' | 'account' | 'other';

const QUERY: QuerySchema<'status' | 'category'> = {
  status: { default: 'open', allowed: ['all', 'open', 'in_progress', 'waiting_user', 'resolved'] },
  category: { default: 'all', allowed: ['all', 'question', 'problem', 'account', 'other'] },
};

function TicketLink({ item, from }: { item: AdminSupportRow; from: { from: string } }) {
  return (
    <AppLink to={`/admin/support/${item.id}`} state={from} className="flex min-w-0 items-center gap-3 rounded-md focus-ring">
      <Avatar id={item.authorId} name={item.author ?? '?'} avatar="" size={36} className="flex-none" />
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-text-primary">{item.subject}</span>
        <span className="block truncate text-caption text-text-muted">{item.author ? `@${item.author}` : 'conta apagada'}</span>
      </span>
    </AppLink>
  );
}

const lastWord = (item: AdminSupportRow) => (item.lastFromTeam ? 'Da equipe' : 'Do usuário');
const messages = (item: AdminSupportRow): string => `${item.messageCount} ${plural(item.messageCount, 'mensagem', 'mensagens')}`;
/** the person wrote last and the ticket is still open: the team owes an answer */
const awaitsTeam = (item: AdminSupportRow) => !item.lastFromTeam && item.status !== 'resolved';

function LastMessage({ item }: { item: AdminSupportRow }) {
  return (
    <span className="inline-flex items-center gap-2">
      {awaitsTeam(item) && <span className="size-2 flex-none rounded-full bg-accent-primary" aria-hidden title="Aguardando a equipe" />}
      <span className={awaitsTeam(item) ? 'font-medium text-text-strong' : undefined}>{lastWord(item)} · {messages(item)}</span>
    </span>
  );
}

/** The support queue: the ticket with the most recent message first. */
export function SupportPage() {
  const { filters, update, clear, active, identity } = useAdminQuery(QUERY);
  const { pathname, search } = useLocation();
  const tableFits = useAdminTableFits(760);
  const status = filters.status as StatusFilter;
  const category = filters.category as CategoryFilter;
  const fetchPage = useCallback((cursor: string | null) => fetchAdminSupportList({
    status: status === 'all' ? undefined : status, category: category === 'all' ? undefined : category,
  }, cursor), [status, category]);
  const list = useAdminList(fetchPage, identity, (item) => item.id);
  const origin = fromList(pathname, search);

  return (
    <div className="flex flex-col gap-5 @[760px]:gap-6">
      <AdminPageTitle title="Suporte" description="Tickets que as pessoas abriram nas configurações do app. Abra um para ler a conversa, responder e mudar a situação: a pessoa vê tudo no app na hora." />
      <AdminListToolbar
        filters={(
          <>
            <AdminSelectField<StatusFilter> label="Situação" value={status} onChange={(next) => update({ status: next })}
              options={[
                { value: 'open', label: 'Abertos' }, { value: 'in_progress', label: 'Em andamento' }, { value: 'waiting_user', label: 'Aguardando usuário' },
                { value: 'resolved', label: 'Resolvidos' }, { value: 'all', label: 'Todos' },
              ]} />
            <AdminSelectField<CategoryFilter> label="Tipo" value={category} onChange={(next) => update({ category: next })}
              options={[
                { value: 'all', label: 'Todos' }, { value: 'question', label: 'Dúvidas' }, { value: 'problem', label: 'Problemas' },
                { value: 'account', label: 'Conta' }, { value: 'other', label: 'Outros' },
              ]} />
          </>
        )}
        loading={list.status === 'loading'}
        summary={list.status === 'ready' && list.items.length > 0 ? `${list.items.length} ${plural(list.items.length, 'ticket carregado', 'tickets carregados')}${list.hasMore ? ' (há mais resultados)' : ''}` : undefined}
        onClear={active ? clear : undefined}
      />
      <ListChrome list={list} empty={{ title: 'Nenhum ticket aberto', description: 'Tudo em dia. Os tickets que as pessoas abrirem aparecem aqui.' }} onClearFilters={active ? clear : undefined} skeleton={tableFits ? <AdminTableSkeleton columns={5} /> : <AdminStackedSkeleton />}>
        {tableFits ? (
          <AdminTable caption="Tickets de suporte">
            <thead>
              <tr>
                <AdminTh className="min-w-52">Ticket</AdminTh><AdminTh>Tipo</AdminTh><AdminTh>Situação</AdminTh><AdminTh>Última mensagem</AdminTh><AdminTh>Atividade</AdminTh>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <AdminTr key={item.id}>
                  <AdminTd className="max-w-0 w-[36%]"><TicketLink item={item} from={origin} /></AdminTd>
                  <AdminTd>{supportCategoryLabel(item.category)}</AdminTd>
                  <AdminTd><Badge value={item.status} label={SUPPORT_STATUS_TEXT[item.status]} /></AdminTd>
                  <AdminTd><LastMessage item={item} /></AdminTd>
                  <AdminTd className="whitespace-nowrap">{formatWhenShort(item.lastMessageAt)}</AdminTd>
                </AdminTr>
              ))}
            </tbody>
          </AdminTable>
        ) : (
          <AdminStackedList>
            {list.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2">
                <TicketLink item={item} from={origin} />
                <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted">
                  <Badge value={item.status} label={SUPPORT_STATUS_TEXT[item.status]} />
                  <span>{supportCategoryLabel(item.category)}</span>
                  <LastMessage item={item} />
                  <span>{formatWhen(item.lastMessageAt)}</span>
                </div>
              </li>
            ))}
          </AdminStackedList>
        )}
      </ListChrome>
    </div>
  );
}
