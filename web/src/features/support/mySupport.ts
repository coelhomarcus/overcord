import { apiFetch } from '@/shared/api/api';
import { createResourceCache, useResource } from '@/shared/lib/resourceCache';

export type SupportCategory = 'question' | 'problem' | 'account' | 'other';
export type SupportStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved';

/** One of the account's tickets in its list, as the server shows it to its author (modules/support). */
export interface OwnTicket {
  id: string;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  createdAt: string;
  lastMessageAt: string;
  /** the team answered or changed it since the author last read it */
  unseen: boolean;
}

/** A message of a ticket: the author's or the team's, never which admin wrote it. */
interface TicketMessage {
  id: string;
  fromTeam: boolean;
  body: string;
  createdAt: string;
  /** written here and still on its way to the server */
  pending?: boolean;
}

export interface TicketConversation { ticket: OwnTicket; messages: TicketMessage[] }

// the server's limits (modules/support/supportPolicy.ts)
export const SUPPORT_SUBJECT_MIN = 3;
export const SUPPORT_SUBJECT_MAX = 100;
export const SUPPORT_FIRST_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 4000;

const MINE = 'mine';

/** The account's tickets, shared by the top bar's dot and the Support settings. Cleared on sign-out with every other cache. */
const listCache = createResourceCache<OwnTicket[]>(async (_key, signal) => {
  const { items } = await apiFetch<{ items: OwnTicket[] }>('/api/support/tickets', { signal });
  return items;
}, { max: 1 });

/** One ticket's conversation, by id. */
const ticketCache = createResourceCache<TicketConversation>((id, signal) =>
  apiFetch<TicketConversation>(`/api/support/tickets/${encodeURIComponent(id)}`, { signal }), { max: 20 });

export function useMyTickets() {
  return useResource(listCache, MINE);
}

export function useTicket(id: string | null) {
  return useResource(ticketCache, id);
}

/** Read again: the server said a ticket changed (`support-updated`), in this tab or another. The open
 * conversation is read again only if it was loaded already. */
export function reloadSupportTicket(ticketId: string): void {
  void listCache.load(MINE, Symbol('support-updated')).catch(() => {});
  if (ticketCache.peek(ticketId)) void ticketCache.load(ticketId, Symbol('support-updated')).catch(() => {});
}

function patchListed(id: string, patch: Partial<OwnTicket>): void {
  const current = listCache.peek(MINE)?.value;
  if (current) listCache.set(MINE, current.map((item) => (item.id === id ? { ...item, ...patch } : item)), { local: true });
}

export async function openTicket(input: { category: SupportCategory; subject: string; body: string }): Promise<OwnTicket> {
  const { ticket } = await apiFetch<{ ticket: OwnTicket }>('/api/support/tickets', { method: 'POST', body: JSON.stringify(input) });
  const current = listCache.peek(MINE)?.value ?? [];
  listCache.set(MINE, [ticket, ...current.filter((other) => other.id !== ticket.id)]);
  return ticket;
}

/** Shows the message at once, as sending; takes it back if the server refuses, and the caller says why. */
export async function replyToTicket(id: string, body: string): Promise<void> {
  const before = ticketCache.peek(id)?.value;
  const listed = listCache.peek(MINE)?.value?.find((item) => item.id === id);
  const draft: TicketMessage = { id: `pending:${Date.now()}`, fromTeam: false, body, createdAt: new Date().toISOString(), pending: true };
  if (before) {
    ticketCache.set(id, { ticket: { ...before.ticket, status: 'open' }, messages: [...before.messages, draft] }, { local: true });
  }
  patchListed(id, { status: 'open' });
  try {
    const { message } = await apiFetch<{ message: TicketMessage }>(`/api/support/tickets/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
    const now = ticketCache.peek(id)?.value;
    if (now) {
      ticketCache.set(id, {
        ticket: { ...now.ticket, status: 'open', lastMessageAt: message.createdAt },
        messages: now.messages.map((item) => (item.id === draft.id ? message : item)),
      });
    }
    patchListed(id, { lastMessageAt: message.createdAt });
  } catch (err) {
    if (before) ticketCache.set(id, before, { local: true });
    if (listed) patchListed(id, { status: listed.status });
    throw err;
  }
}

/** Reading the conversation is reading the news: the dot goes at once, here and in other tabs. */
export async function markTicketSeen(id: string): Promise<void> {
  const listed = listCache.peek(MINE)?.value?.find((item) => item.id === id);
  const open = ticketCache.peek(id)?.value;
  if (!listed?.unseen && !open?.ticket.unseen) return;
  patchListed(id, { unseen: false });
  if (open) ticketCache.set(id, { ...open, ticket: { ...open.ticket, unseen: false } }, { local: true });
  await apiFetch(`/api/support/tickets/${encodeURIComponent(id)}/seen`, { method: 'POST' }).catch(() => reloadSupportTicket(id));
}

/** How many tickets the team answered or moved that the author has not read yet. */
export function useSupportNews(): number {
  const { value } = useMyTickets();
  return value?.filter((item) => item.unseen).length ?? 0;
}
