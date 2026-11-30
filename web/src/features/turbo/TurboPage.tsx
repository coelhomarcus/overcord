import { useEffect, useRef, useState, type RefObject } from 'react';
import { CaretDownIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { cn } from '@/shared/lib/utils';
import { TurboCompare, TurboPlanCards } from './TurboPlans';
import { TurboBestOf, TurboWhy } from './TurboShowcase';
import { TurboIcon } from './TurboIcon';
import { TurboOrnaments } from './TurboOrnaments';
import { TurboSection } from './TurboSection';
import { TURBO_CTA, TURBO_DISPLAY } from './turboStyles';
import { openTurboCheckout } from './turboCheckout';
import { TURBO_UNTIL } from './turboPerks';
import { TURBO_NAME, TURBO_SUBSCRIBE } from './turboText';
import { useTurboSizes } from './useAttachmentLimit';
import { useTurbo } from './useTurbo';

// the page's parts, in order, as its tabs name them
const SECTIONS = [
  { id: 'turbo-inicio', label: 'Início' },
  { id: 'turbo-por-que', label: 'Por que existe' },
  { id: 'turbo-melhor', label: `Melhor do ${TURBO_NAME}` },
  { id: 'turbo-planos', label: 'Planos' },
  { id: 'turbo-comparar', label: 'Comparar' },
  { id: 'turbo-duvidas', label: 'Dúvidas' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];
const SECTION_IDS: readonly SectionId[] = SECTIONS.map((section) => section.id);

const FAQ: readonly { question: string; answer: string }[] = [
  {
    question: 'Qual a diferença entre pagamento único e mensal?',
    answer: 'O pagamento único libera 1 mês de Turbo, por Pix ou cartão, e não renova sozinho. O mensal é uma assinatura no cartão que renova todo mês até você cancelar.',
  },
  {
    question: 'Posso cancelar quando quiser?',
    answer: 'Sim. O mensal você cancela a qualquer momento, e o Turbo continua até o fim do mês já pago. O pagamento único não precisa ser cancelado: ele só acaba.',
  },
  {
    question: 'O que acontece quando o Turbo acaba?',
    answer: 'Você volta aos limites do plano grátis. As mensagens que você já enviou continuam com os emojis e figurinhas de outros servidores; se editar uma delas, os que você não puder mais usar viram texto.',
  },
  {
    question: 'Para onde vai o dinheiro?',
    answer: 'Para manter o Overcord no ar: os servidores, o armazenamento dos arquivos e as chamadas de voz e vídeo.',
  },
  {
    question: 'Como consigo o Turbo agora?',
    answer: 'O pagamento ainda não está aberto. Por enquanto, a equipe do Overcord concede o Turbo a algumas contas.',
  },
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

/** Whether `target` is on screen inside `scrollRef`: the floating bar waits for the hero's buttons to leave. */
function useInView(scrollRef: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), { root: scrollRef.current });
    observer.observe(element);
    return () => observer.disconnect();
  }, [scrollRef, target]);
  return inView;
}

/** What Turbo, the paid tier, gives and costs, and why it exists: tabs over a long page, the plans with a
 * way to pay, a comparison and a floating subscribe bar. Payment opens with Mercado Pago
 * (OVERCORD-187); until then the checkout ends in "Em breve". */
export function TurboPage() {
  const turbo = useTurbo();
  const sizes = useTurboSizes();
  const scrollRef = useRef<HTMLDivElement>(null);
  const heroActionsRef = useRef<HTMLDivElement>(null);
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
  const heroActionsInView = useInView(scrollRef, heroActionsRef);
  const showBar = !turbo.active && !heroActionsInView;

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
        {!turbo.active && (
          <Button type="button" size="sm" className="turbo-fill hidden flex-none border-0 font-semibold text-white hover:brightness-110 md:inline-flex" onClick={() => openTurboCheckout()}>
            <TurboIcon size={16} onColor />
            {TURBO_SUBSCRIBE}
          </Button>
        )}
      </header>

      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto">
        <section id="turbo-inicio" aria-labelledby="turbo-inicio-title" tabIndex={-1} className="turbo-hero relative isolate overflow-hidden px-4 pt-16 pb-20 text-center text-white outline-none md:pt-24 md:pb-24">
          <TurboOrnaments set="hero" />
          <h2 id="turbo-inicio-title" className={cn(TURBO_DISPLAY, 'mx-auto max-w-4xl text-[clamp(2.25rem,6.5vw,4.75rem)] leading-none drop-shadow-[0_4px_24px_rgb(0_0_0/0.25)]')}>
            {turbo.active ? `Seu ${TURBO_NAME} está ativo` : `Mais Overcord com o ${TURBO_NAME}`}
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-body text-white/90 md:text-title">
            {turbo.active && turbo.until
              ? `Até ${TURBO_UNTIL.format(turbo.until)}. Obrigado por ajudar a manter o Overcord no ar.`
              : `Um perfil com a sua cara, arquivos de até ${sizes.turbo}, transmissões em HD e suas expressões em qualquer lugar, enquanto você ajuda a manter o Overcord no ar.`}
          </p>
          <div ref={heroActionsRef} className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {!turbo.active && (
              <Button type="button" size="lg" className={cn(TURBO_CTA, 'h-12 px-6 text-body')} onClick={() => openTurboCheckout()}>
                <TurboIcon size={20} />
                {TURBO_SUBSCRIBE}
              </Button>
            )}
            <Button type="button" size="lg" className="h-12 border-0 bg-white/12 px-6 text-body font-semibold text-white ring-1 ring-white/20 hover:bg-white/20" onClick={() => jumpTo(turbo.active ? 'turbo-melhor' : 'turbo-planos')}>
              {turbo.active ? 'Ver o que ele libera' : 'Ver planos'}
            </Button>
          </div>
          {!turbo.active && <p className="mx-auto mt-4 max-w-md text-caption text-white/70">Pagamento único ou mensal, por Pix ou cartão. O mensal você cancela quando quiser.</p>}
        </section>
        <div aria-hidden className="h-16 bg-linear-to-b from-turbo-deep to-transparent" />

        <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 pt-10 pb-24 md:px-8">
          <TurboWhy id="turbo-por-que" />
          <TurboBestOf id="turbo-melhor" sizes={sizes} />
          <TurboPlanCards id="turbo-planos" sizes={sizes} turbo={turbo} />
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

        <section aria-labelledby="turbo-cta-title" className="relative isolate overflow-hidden">
          <div aria-hidden className="h-16 bg-linear-to-t from-turbo-deep to-transparent" />
          <div className={cn('turbo-cta relative isolate flex flex-col items-center gap-6 px-4 pt-8 text-center text-white', turbo.active ? 'pb-20' : 'pb-36')}>
            <TurboOrnaments set="cta" />
            <span data-kubai-trigger className="drop-shadow-[0_16px_32px_rgb(0_0_0/0.35)]"><TurboIcon size={120} /></span>
            <h2 id="turbo-cta-title" className={cn(TURBO_DISPLAY, 'max-w-3xl text-[clamp(2rem,5.5vw,4rem)] leading-none')}>
              {turbo.active ? 'Valeu por manter o Overcord no ar!' : 'Bora manter o Overcord no ar?'}
            </h2>
          </div>
        </section>

        {!turbo.active && (
          // sticks to the bottom while the hero's buttons are out of sight, and comes to rest inside the
          // closing call at the end of the page
          <div
            inert={!showBar}
            aria-hidden={!showBar}
            className={cn(
              'sticky bottom-4 z-10 mx-auto -mt-28 mb-12 flex w-fit gap-2 rounded-2xl bg-turbo-deep/85 p-2 ring-1 ring-white/12 shadow-popover backdrop-blur-md transition-[opacity,translate] duration-200 ease-out-expo motion-reduce:transition-none',
              showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
            )}
          >
            <Button type="button" size="lg" className={cn(TURBO_CTA, 'h-11 px-5')} onClick={() => openTurboCheckout()}>
              <TurboIcon size={18} />
              {TURBO_SUBSCRIBE}
            </Button>
            <Button type="button" size="lg" className="h-11 border-0 bg-white/10 px-5 font-semibold text-white hover:bg-white/18" onClick={() => jumpTo('turbo-planos')}>
              Ver planos
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
