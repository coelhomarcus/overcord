import { useTranslation } from 'react-i18next';
import { i18n as uiI18n } from '@/shared/i18n';
import { Fragment, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { parseMessage, type Inline } from './messageMarkup';

// A message's text drawn the way web/src/features/chat/ChatMessageText.tsx draws it, with the same
// classes, for previews of what people will receive. It leaves out what a preview cannot know or a DM
// cannot have: mention chips (a DM's @name becomes one only for an account the reader knows, and
// @everyone notifies nobody there), server emojis and role mentions, link preview cards and the
// colours of code blocks. Keep it in step with that file.

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text': return <Fragment key={index}>{node.text}</Fragment>;
      case 'code': return <code key={index} className="rounded-sm bg-fill-code px-1 py-0.5 font-mono text-[0.875em]">{node.text}</code>;
      case 'link': return <a key={index} href={node.url} target="_blank" rel="noopener noreferrer" className="break-all text-link hover:underline">{node.url}</a>;
      case 'mention': return <Fragment key={index}>@{node.name}</Fragment>;
      case 'roleMention': return <Fragment key={index}>{uiI18n.t('messages:loadExcluded')}</Fragment>;
      case 'customEmoji': return <Fragment key={index}>:{node.name}:</Fragment>;
      case 'bold': return <strong key={index} className="font-semibold text-text-primary">{renderInline(node.children)}</strong>;
      case 'italic': return <em key={index}>{renderInline(node.children)}</em>;
      case 'strike': return <s key={index}>{renderInline(node.children)}</s>;
      case 'spoiler': return <Spoiler key={index}>{renderInline(node.children)}</Spoiler>;
    }
  });
}

/** ||Hidden text||: a dark block until clicked, as in the app. */
function Spoiler({ children }: { children: ReactNode }) {
  const { t: translateMessagesText } = useTranslation('messages');
  const [revealed, setRevealed] = useState(false);
  if (revealed) return <span className="rounded-sm bg-fill-subtle">{children}</span>;
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={translateMessagesText('spoilerTapToReveal')}
      onClick={(event) => { event.stopPropagation(); setRevealed(true); }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        setRevealed(true);
      }}
      className="cursor-pointer rounded-sm bg-text-muted focus-ring"
    >
      <span inert className="invisible">{children}</span>
    </span>
  );
}

export function MessageText({ text }: { text: string }) {
  const blocks = useMemo(() => parseMessage(text), [text]);
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph':
            return <p key={index} className="whitespace-pre-wrap wrap-break-word">{renderInline(block.children)}</p>;
          case 'code':
            return (
              <div key={index} className="relative my-1 max-w-full">
                <pre className="max-w-full overflow-x-auto rounded-md border border-border bg-fill-code p-3 font-mono text-label leading-relaxed"><code>{block.code}</code></pre>
              </div>
            );
          case 'quote':
            return <blockquote key={index} className="my-0.5 whitespace-pre-wrap wrap-break-word border-l-4 border-border-strong pl-3 text-text-muted">{renderInline(block.children)}</blockquote>;
          case 'gap':
            return <div key={index} aria-hidden>{Array.from({ length: block.lines }, (_, line) => <br key={line} />)}</div>;
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul';
            return (
              <List key={index} className={cn('my-0.5 pl-6 wrap-break-word', block.ordered ? 'list-decimal' : 'list-disc')}>
                {block.items.map((item, i) => <li key={i}>{renderInline(item)}</li>)}
              </List>
            );
          }
        }
      })}
    </>
  );
}
