import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ApiError, acceptInvitation, declineInvitation, fetchReceivedInvitations } from '@/shared/api/api';
import type { ReceivedInvitationEntry } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { ServerIcon } from '@/shared/ui/ServerIcon';
import { ActionFeedback } from './ActionFeedback';
import type { Feedback } from './ActionFeedback';
import { useFriends } from './FriendsContext';
import { ListSectionHeader } from './ListSectionHeader';
import { LoadMoreFooter } from './LoadMoreFooter';
import { SearchEmpty } from './SearchEmpty';
import { usePendingIds } from './usePendingIds';
import { FadeIn, RevealList, RevealRow, SocialRowsSkeleton } from './listReveal';
import { useLoadingPhase } from './useLoadingPhase';
import { useRememberedList } from './useRememberedList';
import { plural } from '@/shared/lib/plural';

const HEADING_ID = 'invitations-title';
const invitationKey = (entry: ReceivedInvitationEntry) => entry.id;

export function ServerInvitationsView({ search, onOpenProfile }: { search: string; onOpenProfile: (userId: string) => void }) {
  const { revision, bump } = useFriends();
  const pending = usePendingIds();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const clearFeedback = useCallback(() => setFeedback(null), []);
  const fetchPage = useCallback((cursor: string | null) => fetchReceivedInvitations(cursor, search), [search]);
  const list = useRememberedList(fetchPage, `invitations|${search}`, { revision, getKey: invitationKey });
  const phase = useLoadingPhase(list.status === 'loading');

  async function act(id: string, action: (id: string) => Promise<unknown>, success: string) {
    setFeedback(null);
    const outcome = await pending.run(id, () => action(id));
    if (!outcome) return;
    if (!outcome.ok) {
      // a failed accept (expired, full, no longer friends) leaves the row stale:
      // re-read it, and keep saying why
      setFeedback({ tone: 'error', text: describeInvitationError(outcome.error) });
      bump();
      return;
    }
    list.removeItem(id);
    setFeedback({ tone: 'success', text: success });
    document.getElementById(HEADING_ID)?.focus();
    bump();
  }

  let body: ReactNode;
  if (phase === 'skeleton') {
    body = <SocialRowsSkeleton label="Carregando convites…" rows={2} kind="invitation" />;
  } else if (list.status === 'error') {
    body = (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-body text-text-muted">Não foi possível carregar os convites.</p>
        <Button type="button" variant="secondary" size="sm" onClick={list.retry}>Tentar de novo</Button>
      </div>
    );
  } else if (list.items.length === 0) {
    body = (
      <FadeIn skip={list.restored}>
        {search ? <SearchEmpty query={search} compact />
          : <EmptyState size="compact" illustration="servers" title="Nenhum convite de servidor" description="Quando alguém te convidar para um servidor, o convite aparece aqui." />}
      </FadeIn>
    );
  } else {
    body = (
      <RevealList restored={list.restored}>
        {list.items.map((entry) => {
          const busy = pending.isPending(entry.id);
          return (
            <RevealRow key={entry.id}>
              <div className="flex flex-wrap items-center gap-3 rounded-md px-3 py-3 transition-colors hover:bg-fill-subtle">
                <ServerIcon id={entry.server.id} name={entry.server.name} icon={entry.server.icon} size={40} active />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate text-body font-medium text-text-primary">{entry.server.name}</p>
                  <p className="truncate text-caption text-text-muted">
                    de{' '}
                    <button type="button" onClick={() => onOpenProfile(entry.inviter.id)} className="rounded-sm focus-ring hover:underline">{entry.inviter.displayName}</button>
                    {` · ${plural(entry.server.memberCount, `${entry.server.memberCount} membro`, `${entry.server.memberCount} membros`, `${entry.server.memberCount} membros`)}`}
                  </p>
                </div>
                <div className="flex flex-none items-center gap-1.5">
                  <Button type="button" size="sm" disabled={busy} onClick={() => void act(entry.id, acceptInvitation, 'Você entrou no servidor.')}>Entrar</Button>
                  <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void act(entry.id, declineInvitation, 'Convite recusado.')}>Recusar</Button>
                </div>
              </div>
            </RevealRow>
          );
        })}
      </RevealList>
    );
  }

  return (
    <section id="invitations" aria-labelledby={HEADING_ID} className="flex scroll-mt-4 flex-col gap-2">
        <ListSectionHeader id={HEADING_ID} title="Convites de servidor" />
        <ActionFeedback feedback={feedback} onClear={clearFeedback} />
        {body}
        {phase === 'content' && list.status === 'ready' && <LoadMoreFooter list={list} className="pt-2" />}
    </section>
  );
}

function describeInvitationError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === ERROR_CODES.server_full) return 'O servidor está cheio.';
    if (err.code === ERROR_CODES.quota_exceeded) return 'Você já participa do máximo de servidores permitido.';
  }
  return 'Não foi possível concluir a ação. Tente de novo.';
}
