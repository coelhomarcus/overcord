import type { ReactNode } from 'react';
import {
  BellRingingIcon, CheckCircleIcon, DeviceMobileIcon, DownloadSimpleIcon, ExportIcon,
  GlobeIcon, InfoIcon, LightningIcon, PlusSquareIcon,
  type IconComponent,
} from '@/shared/ui/icons';
import { useInstall } from '@/features/install/installPrompt';
import { Button } from '@/shared/ui/primitives/button';
import { SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';

export function DownloadsSettings() {
  return (
    <SettingsSections>
      <SettingsSection id="get-the-app" title="Instale o Overcord" description="Use o Overcord em uma janela própria no computador ou pelo ícone na tela de início do celular.">
        <AppCard
          id="web-app"
          icon={GlobeIcon}
          platforms="Celular e computador"
          title="Web app"
          description="O próprio Overcord do navegador, instalado como app: ganha um ícone na tela de início ou na barra de tarefas e abre sem a barra de endereço. Não há nada para baixar."
          features={[
            { icon: DeviceMobileIcon, text: 'Funciona no Android, iPhone, Windows, Mac e Linux' },
            { icon: BellRingingIcon, text: 'Notificações push, mesmo com o navegador fechado' },
            { icon: LightningIcon, text: 'Leve e sempre na versão mais nova' },
          ]}
        >
          <WebAppInstall />
        </AppCard>
      </SettingsSection>
    </SettingsSections>
  );
}

function WebAppInstall() {
  const { method, installed, install } = useInstall();

  if (installed) return <StatusLine>O web app está instalado neste aparelho.</StatusLine>;
  if (method === 'prompt') {
    return (
      <Button type="button" size="lg" className="h-11 w-full text-body" onClick={() => void install()}>
        <DownloadSimpleIcon weight="fill" aria-hidden />
        Instalar web app
      </Button>
    );
  }
  if (method === 'ios') {
    const steps: { icon?: IconComponent; text: string }[] = [
      { icon: ExportIcon, text: 'Toque em Compartilhar' },
      { icon: PlusSquareIcon, text: 'Escolha “Adicionar à Tela de Início”' },
      { text: 'Toque em Adicionar' },
    ];
    return (
      <div className="flex flex-col gap-3">
        <p className="text-label font-semibold text-text-primary">No Safari, em três toques:</p>
        <ol className="flex flex-col gap-2.5">
          {steps.map(({ icon: Icon, text }, index) => (
            <li key={text} className="flex items-center gap-3 text-label text-text-primary">
              <span aria-hidden className="flex size-6 flex-none items-center justify-center rounded-full bg-accent-primary text-caption font-bold text-primary-foreground">{index + 1}</span>
              <span className="min-w-0 flex-1">{text}</span>
              {Icon && <Icon size={20} aria-hidden className="flex-none text-accent-text" />}
            </li>
          ))}
        </ol>
        <p className="text-caption text-text-muted">No iPhone, as notificações só funcionam com o web app instalado.</p>
      </div>
    );
  }
  return <Hint>Este navegador não oferece a instalação. Use o Chrome ou o Edge (computador e Android) ou o Safari (iPhone e iPad). Se você já dispensou o convite, procure “Instalar Overcord” no menu do navegador.</Hint>;
}

interface AppCardProps {
  /** also the search result's target (`/settings/downloads#web-app`) */
  id: string;
  icon: IconComponent;
  platforms: string;
  title: string;
  description: string;
  features: { icon: IconComponent; text: string }[];
  children: ReactNode;
}

function AppCard({ id, icon: Icon, platforms, title, description, features, children }: AppCardProps) {
  const headingId = `${id}-title`;
  return (
    <article
      id={id}
      aria-labelledby={headingId}
      // focus target for a search result, as SettingsSection is
      tabIndex={-1}
      className="flex max-w-lg scroll-mt-10 flex-col overflow-hidden rounded-xl border border-border-default bg-bg-card outline-none"
    >
      <div className="bg-[radial-gradient(ellipse_at_top_left,color-mix(in_oklch,var(--color-accent-primary)_24%,transparent),transparent_70%)] px-5 pb-4 pt-5">
        <div className="flex items-start justify-between gap-3">
          <span aria-hidden className="flex size-12 items-center justify-center rounded-xl border border-border-default bg-surface-rail text-text-strong shadow-popover">
            <Icon size={26} weight="fill" />
          </span>
        </div>
        <p className="mt-4 text-caption font-semibold uppercase tracking-wide text-text-muted">{platforms}</p>
        <h4 id={headingId} className="mt-1 text-heading font-bold text-text-strong">{title}</h4>
        <p className="mt-2 text-label text-text-secondary">{description}</p>
      </div>
      <ul className="flex flex-col gap-2.5 px-5 pb-5 pt-1">
        {features.map(({ icon: FeatureIcon, text }) => (
          <li key={text} className="flex items-center gap-3 text-label text-text-primary">
            <span aria-hidden className="flex size-7 flex-none items-center justify-center rounded-md bg-fill-subtle text-accent-text">
              <FeatureIcon size={16} weight="fill" />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-border-divider px-5 py-4">{children}</div>
    </article>
  );
}

function StatusLine({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-label font-medium text-green">
      <CheckCircleIcon size={18} weight="fill" aria-hidden className="flex-none" />
      {children}
    </p>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-label text-text-muted">
      <InfoIcon size={18} weight="fill" aria-hidden className="mt-px flex-none" />
      {children}
    </p>
  );
}
