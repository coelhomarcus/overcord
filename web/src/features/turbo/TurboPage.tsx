import { useEffect, useRef, useState, type RefObject } from 'react';
import { CaretDownIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { cn } from '@/shared/lib/utils';
import { TurboCompare } from './TurboPlans';
import { TurboBestOf, TurboWhy } from './TurboShowcase';
import { TurboIcon } from './TurboIcon';
import { TurboOrnaments } from './TurboOrnaments';
import { TurboSection } from './TurboSection';
import { TURBO_DISPLAY } from './turboStyles';
import { TURBO_UNTIL } from './turboPerks';
import { TURBO_NAME, TURBO_REQUEST } from './turboText';
import { useTurboSizes } from './useAttachmentLimit';
import { useTurbo } from './useTurbo';

// the page's parts, in order, as its tabs name them
const SECTIONS = [
  { id: 'turbo-inicio', label: 'Início' },
  { id: 'turbo-por-que', label: 'Como obter' },
  { id: 'turbo-melhor', label: `Melhor do ${TURBO_NAME}` },
  { id: 'turbo-comparar', label: 'Comparar' },
  { id: 'turbo-duvidas', label: 'Dúvidas' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];
const SECTION_IDS: readonly SectionId[] = SECTIONS.map((section) => section.id);

const FAQ = [
  { question: 'Como consigo o Turbo?', answer: TURBO_REQUEST },
  { question: 'O que acontece quando o Turbo acaba?', answer: 'Sua conta volta aos limites padrão. As mensagens já enviadas são preservadas.' },
];

const prefersReducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function jumpTo(id: SectionId) {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  section.focus({ preventScroll: true });
}

/** The section a reader is in: the last one whose top has passed a third of the way down, or the last
 * one once the page is scrolled to its end. */
function useCurrentSection(scrollRef: RefObject<HTMLElement | null>): SectionId {
  const [current, setCurrent] = useState<SectionId>(SECTION_IDS[0]!);
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = root.getBoundingClientRect().top + root.clientHeight / 3;
      let next = SECTION_IDS[0]!;
      if (root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 2) next = SECTION_IDS[SECTION_IDS.length - 1]!;
      else for (const id of SECTION_IDS) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line) next = id;
      setCurrent(next);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    onScroll();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [scrollRef]);
  return current;
}

export function TurboPage() {
  const turbo = useTurbo();
  const sizes = useTurboSizes();
  const scrollRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const current = useCurrentSection(scrollRef);
  // on a narrow screen the tabs scroll sideways: keep the current one in sight
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !tab) return;
    if (tab.offsetLeft < nav.scrollLeft || tab.offsetLeft + tab.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: tab.offsetLeft - 16, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }, [current]);

  return (
    <main className="flex h-full min-h-0 flex-col">
      <header className="flex h-header flex-none items-center gap-5 border-b border-border-subtle px-4">
        <h1 className="flex flex-none items-center">
          <TurboIcon size={26} trigger="hover" />
          <span className="sr-only">{TURBO_NAME}</span>
        </h1>
        <nav ref={navRef} aria-label={`Seções do ${TURBO_NAME}`} className="relative flex min-w-0 flex-1 self-stretch overflow-x-auto [scrollbar-width:none]">
          <ul className="flex items-stretch gap-5">
            {SECTIONS.map(({ id, label }) => (
              <li key={id} className="flex">
                <button
                  type="button"
                  aria-current={current === id ? 'location' : undefined}
                  onClick={() => jumpTo(id)}
                  className={cn(
                    'relative flex items-center rounded-sm text-label font-medium whitespace-nowrap transition-colors focus-ring motion-reduce:transition-none',
                    'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors',
                    current === id ? 'text-text-strong after:bg-text-strong' : 'text-text-muted hover:text-text-primary after:bg-transparent',
                  )}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto">
        <section id="turbo-inicio" aria-labelledby="turbo-inicio-title" tabIndex={-1} className="turbo-hero relative isolate overflow-hidden px-4 pt-16 pb-20 text-center text-white outline-none md:pt-24 md:pb-24">
          <TurboOrnaments set="hero" />
          <h2 id="turbo-inicio-title" className={cn(TURBO_DISPLAY, 'mx-auto max-w-4xl text-[clamp(2.25rem,6.5vw,4.75rem)] leading-none drop-shadow-[0_4px_24px_rgb(0_0_0/0.25)]')}>
            {turbo.active ? `Seu ${TURBO_NAME} está ativo` : `Mais Overcord com o ${TURBO_NAME}`}
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-body text-white/90 md:text-title">
            {turbo.active && turbo.until
              ? `Até ${TURBO_UNTIL.format(turbo.until)}.`
              : `Um perfil com a sua cara, arquivos de até ${sizes.turbo}, transmissões em HD e suas expressões em qualquer lugar.`}
          </p>
          {!turbo.active && <p className="mt-7 font-semibold">{TURBO_REQUEST}</p>}
          <Button type="button" variant="secondary" className="mt-4" onClick={() => jumpTo('turbo-melhor')}>
            Ver benefícios
          </Button>
        </section>
        <div aria-hidden className="h-16 bg-linear-to-b from-turbo-deep to-transparent" />

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 pt-10 pb-24 md:px-8">
          <TurboWhy id="turbo-por-que" />
          <TurboBestOf id="turbo-melhor" sizes={sizes} />
          <TurboCompare id="turbo-comparar" sizes={sizes} />
          <TurboSection id="turbo-duvidas" title="Dúvidas">
            <div className="mx-auto flex w-full max-w-3xl flex-col divide-y divide-border-divider rounded-2xl border border-border-default bg-bg-card">
              {FAQ.map((item) => (
                <details key={item.question} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-body font-semibold text-text-strong focus-ring [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <CaretDownIcon aria-hidden size={18} className="flex-none text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <p className="mt-2 text-body text-text-secondary">{item.answer}</p>
                </details>
              ))}
            </div>
          </TurboSection>
        </div>

      </div>
    </main>
  );
}
