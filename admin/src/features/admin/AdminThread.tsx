import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { LinkProps } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { currentLocale } from '@/shared/lib/locale';
import { cn } from '@/shared/lib/utils';
import { SupportIcon } from '@/shared/ui/icons';
import { AppLink } from '@/shared/ui/app-link';
import { CopyIdButton } from './CopyIdButton';
import { formatWhen } from './adminFormat';
import { AdminBackLink, Badge } from './adminUi';
import { statusTone } from './statusTones';
import { RESTORE_LIST } from './useAdminBack';

/** What the person sees as the author of every team message, whoever wrote it. */
export function getTeamName(translate = uiI18n.getFixedT(null, 'support')) {
  return translate('optionTeamOvercord');
}

/** A support ticket: a conversation with the person on the left, what it is and what happened
 * to it on the right, the way a conversation in the app sits beside its members. Narrower, the side
 * folds under the conversation. */
export function AdminThreadLayout({ back, backLabel, title, status, meta, side, children }: {
  back: LinkProps['to'];
  backLabel: string;
  title: string;
  status: ReactNode;
  /** short facts after the status, such as the category and when it arrived */
  meta: string[];
  side: ReactNode;
  children: ReactNode;
}) {
  const { t: translateSupportText } = useTranslation('support');
  return (
    <div className="flex flex-col gap-5">
      <AdminBackLink to={back} state={RESTORE_LIST}>{backLabel}</AdminBackLink>
      <header className="flex min-w-0 flex-col gap-2.5">
        <h1 className="admin-page-heading">{title}</h1>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-label text-text-muted">
          {status}
          {meta.map((item) => <span key={item} className="flex items-center gap-2.5 before:size-1 before:rounded-full before:bg-text-faint">{item}</span>)}
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-5 @[880px]:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
        <aside aria-label={translateSupportText('details')} className="flex min-w-0 flex-col gap-5">{side}</aside>
      </div>
    </div>
  );
}

/** The conversation and, under it, the box that answers it: one panel, like a channel and its composer. */
export function AdminThreadPanel({ label, children, composer }: { label: string; children: ReactNode; composer: ReactNode }) {
  return (
    <section aria-label={label} className="admin-panel flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col px-3 pt-4 pb-3 @[38rem]:px-4">{children}</div>
      <div className="border-t border-border-divider p-3 @[38rem]:p-4">{composer}</div>
    </section>
  );
}

export interface ThreadAuthor {
  /** the account behind a person's message; a team message has none */
  id: string;
  name: string | null;
  team: boolean;
}

/** A message as the app draws one: avatar, name and time on the first of a run, the text under them.
 * A run continues while the same side keeps writing within a few minutes. */
export function AdminThreadMessage({ author, at, body, continued }: { author: ThreadAuthor; at: string; body: string; continued?: boolean }) {
  const { t: translateUi } = useTranslation('support');
  const { t: translateSupport } = useTranslation('support');
  return (
    <li className={cn('group flex gap-3 rounded-lg px-2 py-1 hover:bg-fill-subtle', !continued && 'mt-3 first:mt-0')}>
      <div className="w-10 flex-none">
        {!continued && (author.team ? (
          <span aria-hidden className="mt-0.5 grid size-10 place-items-center rounded-full bg-accent-primary text-surface-app"><SupportIcon size={22} weight="fill" /></span>
        ) : (
          <Avatar id={author.id} name={author.name ?? '?'} avatar="" size={40} className="mt-0.5" />
        ))}
        {continued && <time dateTime={at} className="mt-1 block text-right text-micro text-text-faint opacity-0 tabular-nums group-hover:opacity-100">{shortTime(at)}</time>}
      </div>
      <div className="min-w-0 flex-1">
        {continued ? <span className="sr-only">{authorName(author)}, {formatWhen(at)}: </span> : (
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {author.team ? (
              <>
                <span className="font-medium text-accent-text">{getTeamName(translateSupport)}</span>
                {author.name && <span className="text-caption text-text-muted">@{author.name}</span>}
              </>
            ) : author.name ? (
              <AppLink to={`/admin/users/${author.id}`} className="truncate rounded-sm font-medium text-text-strong focus-ring hover:underline">@{author.name}</AppLink>
            ) : (
              <span className="font-medium text-text-muted">{translateUi('accountDeleted')}</span>
            )}
            <time dateTime={at} className="text-caption text-text-muted">{formatWhen(at)}</time>
          </p>
        )}
        <p className="whitespace-pre-wrap break-words text-label leading-relaxed text-text-primary">{body}</p>
      </div>
    </li>
  );
}

const authorName = (author: ThreadAuthor, translate = uiI18n.getFixedT(null, 'support')) => (author.team ? getTeamName() : author.name ? `@${author.name}` : translate('optionAccountDeleted'));

function shortTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** The writing box of a thread: the text field with its controls under it, inside one bordered box. */
export function AdminComposer({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border-default bg-bg-textarea transition-colors focus-within:border-border-strong">
      {children}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 border-t border-border-subtle px-2.5 py-2.5">{footer}</div>
    </div>
  );
}

/** The states a thread can be left in, as a row of pills: each one a radio, its effect under the row. */
export function AdminStatusPicker<T extends string>({ name, legend, value, current, options, onChange, disabled }: {
  name: string;
  legend: string;
  value: T;
  current: T;
  options: { value: T; label: string; effect: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const { t: translateSupportText } = useTranslation('support');
  const chosen = options.find((option) => option.value === value);
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-1.5">
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const tone = statusTone(option.value) ?? 'var(--color-text-muted)';
          return (
            <label key={option.value} style={{ '--tone': tone } as CSSProperties}
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-default px-2.5 py-1 text-caption font-medium text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary has-checked:border-[color-mix(in_oklab,var(--tone)_55%,transparent)] has-checked:bg-[color-mix(in_oklab,var(--tone)_16%,transparent)] has-checked:text-text-strong has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
              <span aria-hidden className="size-1.5 rounded-full bg-(--tone)" />
              {option.label}
              {option.value === current && <span className="sr-only"> {translateSupportText('current')}</span>}
            </label>
          );
        })}
      </div>
      {chosen && <p className="px-1 text-caption text-text-muted">{chosen.effect}</p>}
    </fieldset>
  );
}

/** The facts beside a thread, label above value, the way a profile lists them. */
export function AdminThreadFacts({ id, idLabel, status, children }: { id: string; idLabel: string; status: { value: string; label: string }; children: ReactNode }) {
  const { t: translateUi } = useTranslation('support');
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="admin-panel admin-card-inset flex flex-col gap-4">
      <h2 id={headingId} className="text-[1.0625rem] leading-snug font-medium tracking-[-0.01em] text-text-strong">{translateUi('details')}</h2>
      <dl className="flex flex-col gap-3.5">
        <AdminThreadFact label={translateUi('status')}><Badge value={status.value} label={status.label} /></AdminThreadFact>
        {children}
        <AdminThreadFact label="ID">
          <span className="flex min-w-0 items-center gap-1">
            <code className="min-w-0 truncate text-caption text-text-secondary">{id}</code>
            <CopyIdButton id={id} label={idLabel} />
          </span>
        </AdminThreadFact>
      </dl>
    </section>
  );
}

export function AdminThreadFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <dt className="text-caption text-text-muted">{label}</dt>
      <dd className="min-w-0 max-w-full text-label font-medium break-words text-text-strong">{children}</dd>
    </div>
  );
}

/** Who wrote in, with their avatar, linking to their account in the admin. */
export function AdminThreadPerson({ id, name }: { id: string; name: string | null }) {
  const { t: translateUi } = useTranslation('support');
  if (!name) return <span className="text-text-muted">{translateUi('accountDeleted')}</span>;
  return (
    <AppLink to={`/admin/users/${id}`} className="flex min-w-0 items-center gap-2 rounded-md focus-ring hover:underline">
      <Avatar id={id} name={name} avatar="" size={24} />
      <span className="truncate">@{name}</span>
    </AppLink>
  );
}
