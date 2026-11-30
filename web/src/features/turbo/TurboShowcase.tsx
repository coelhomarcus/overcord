import type { ReactNode } from 'react';
import Database from 'kubai-icons-react/icons/database';
import FileVideo from 'kubai-icons-react/icons/file-video';
import Gem from 'kubai-icons-react/icons/gem';
import Heart from 'kubai-icons-react/icons/heart';
import MonitorSparkle from 'kubai-icons-react/icons/monitor-sparkle';
import Server from 'kubai-icons-react/icons/server';
import Smile from 'kubai-icons-react/icons/smile';
import Star from 'kubai-icons-react/icons/star';
import Sticker from 'kubai-icons-react/icons/sticker';
import VideoCall from 'kubai-icons-react/icons/video-call';
import type { KubaiIconComponent } from 'kubai-icons-react';
import { BadgeIcon } from '@/features/badges/badgeCatalog';
import { profileThemeProps } from '@/features/profile/profileStyle';
import { StyledName } from '@/features/profile/StyledName';
import type { NameStyle, ProfileStyle } from '@/shared/types/protocol';
import { cn } from '@/shared/lib/utils';
import { CheckIcon } from '@/shared/ui/icons';
import { TurboPanel, TurboSection } from './TurboSection';
import { TURBO_NAME, TURBO_WHY, turboPerks, type TurboPerk, type TurboSizes } from './turboText';

/** A feature told beside its picture: wide, alternating sides; or narrow, the picture on top. */
function FeatureCard({ title, body, visual, layout }: { title: string; body: string; visual: ReactNode; layout: 'left' | 'right' | 'stacked' }) {
  const wide = layout !== 'stacked';
  return (
    <article
      data-kubai-trigger
      className={cn(
        'grid items-center gap-6 overflow-hidden rounded-2xl border border-border-subtle bg-bg-card p-6',
        wide && 'md:grid-cols-2 md:gap-12 md:p-10',
      )}
    >
      <div className={cn('flex flex-col gap-2', wide ? 'md:gap-3' : 'order-2', layout === 'right' && 'md:order-2')}>
        <h3 className={cn('leading-tight font-bold text-text-strong', wide ? 'text-heading md:text-display' : 'text-heading')}>{title}</h3>
        <p className="max-w-prose text-body text-text-secondary">{body}</p>
      </div>
      <div className={cn(!wide && 'order-1', layout === 'right' && 'md:order-1')}>{visual}</div>
    </article>
  );
}

// names as the editor could style them, one effect each, moving as they do on a profile
const SAMPLE_NAMES: readonly { name: string; style: NameStyle }[] = [
  { name: 'Luna', style: { font: 'pixel', effect: 'neon', colors: ['#c026ff'] } },
  { name: 'Caio', style: { font: 'tech', effect: 'prism', colors: ['#ff4d4d', '#ffb84d', '#f9f871', '#4dff88', '#4da6ff'] } },
  { name: 'Bia', style: { font: 'bubble', effect: 'gummy', colors: ['#a7e8ff', '#ffc4e6', '#c8ffd4'] } },
  { name: 'Rafa', style: { font: 'condensed', effect: 'pop', colors: ['#22e07a'] } },
];

function NameStyleVisual() {
  return (
    <TurboPanel>
      <div className="grid w-[84%] grid-cols-2 gap-2.5">
        {SAMPLE_NAMES.map(({ name, style }) => (
          <div key={name} className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2.5 ring-1 ring-white/10 backdrop-blur-sm">
            <span className="size-8 flex-none rounded-full" style={{ background: `linear-gradient(135deg, ${style.colors[0]}, ${style.colors.at(-1)})` }} />
            <StyledName name={name} style={style} motion="always" className="truncate text-heading font-bold" />
          </div>
        ))}
      </div>
    </TurboPanel>
  );
}

const SAMPLE_PROFILE: ProfileStyle = {
  theme: { primary: '#d846bb', accent: '#431192' },
  name: { font: 'serif', effect: 'gradient', colors: ['#ffffff', '#ffc4e6'] },
};

function ProfileThemeVisual() {
  const theme = profileThemeProps(SAMPLE_PROFILE, '5.5rem');
  return (
    <TurboPanel>
      <div className={cn('w-[58%] overflow-hidden rounded-xl ring-1 ring-white/20 shadow-[0_18px_40px_rgb(0_0_0/0.45)]', theme.className)} style={theme.style}>
        <div className="h-14 bg-[linear-gradient(135deg,#ff7ad9,#7a5cff)]" />
        <div className="flex flex-col gap-2 px-4 pb-4">
          <span className="-mt-8 size-14 rounded-full bg-[linear-gradient(135deg,#ffb86b,#ff5fa2)] ring-4 ring-(--profile-top)" />
          <StyledName name="Você" style={SAMPLE_PROFILE.name} motion="always" className="text-heading font-bold" />
          <span className="h-7 w-24 rounded-md bg-(--profile-button)" />
          <span className="h-2 w-3/4 rounded-full bg-white/15" />
          <span className="h-2 w-1/2 rounded-full bg-white/15" />
        </div>
      </div>
      <div className="absolute top-4 right-4 flex flex-col gap-1.5">
        {['#d846bb', '#431192'].map((color) => <span key={color} className="size-6 rounded-md ring-2 ring-white" style={{ background: color }} />)}
      </div>
    </TurboPanel>
  );
}

function UploadsVisual({ sizes }: { sizes: TurboSizes }) {
  const files = ['gameplay-final.mp4', 'fotos-da-viagem.zip'];
  return (
    <TurboPanel>
      <span className="turbo-fill absolute top-4 left-4 rounded-full px-3 py-1 text-label font-bold">{`Até ${sizes.turbo}`}</span>
      <FileVideo size={88} color="#7AD7FF" trigger="parent" className="absolute top-3 right-4" />
      <div className="mt-10 flex w-[80%] flex-col gap-2.5">
        {files.map((name, index) => (
          <div key={name} className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2.5 ring-1 ring-white/10 backdrop-blur-sm">
            <span className="size-8 flex-none rounded-md bg-white/15" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="truncate text-label font-medium">{name}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <span className={cn('turbo-fill block h-full rounded-full', index === 0 ? 'w-full' : 'w-2/3')} />
              </span>
            </span>
            {index === 0 && <CheckIcon size={16} weight="fill" className="flex-none text-green" />}
          </div>
        ))}
      </div>
    </TurboPanel>
  );
}

function StreamVisual() {
  return (
    <TurboPanel>
      <div className="relative aspect-video w-[78%] overflow-hidden rounded-lg bg-[linear-gradient(140deg,#1d1446,#4a1f6e_55%,#b8327a)] ring-1 ring-white/20">
        <span className="absolute top-[22%] left-[18%] size-16 rounded-full bg-[#ffb86b]/70 blur-md" />
        <span className="absolute right-[12%] bottom-[18%] h-10 w-28 rounded-full bg-[#7ad7ff]/40 blur-md" />
        <span className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-black/40 to-transparent" />
        <span className="absolute top-2.5 left-2.5 rounded-sm bg-red px-1.5 py-0.5 text-micro font-bold tracking-wide text-white uppercase">Ao vivo</span>
        <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/55 px-2 py-0.5 text-caption font-semibold">1440p · 60 fps</span>
      </div>
      <MonitorSparkle size={72} color="#C9A6FF" trigger="parent" className="absolute top-2 right-3" />
    </TurboPanel>
  );
}

function ExpressionsVisual() {
  const icons: readonly [KubaiIconComponent, string][] = [[Smile, '#FFD166'], [Heart, '#FF5C8A'], [Sticker, '#7AD7FF'], [Star, '#C9A6FF']];
  return (
    <TurboPanel>
      <div className="flex w-[82%] flex-col gap-2">
        <span className="w-fit rounded-full bg-white/12 px-2.5 py-0.5 text-caption font-medium text-white/85">Mensagem direta</span>
        <div className="flex items-end gap-2.5">
          <span className="size-9 flex-none rounded-full bg-[linear-gradient(135deg,#ff7ad9,#7a5cff)]" />
          <div className="flex flex-wrap gap-1.5 rounded-2xl rounded-bl-sm bg-white/12 p-2.5 ring-1 ring-white/10">
            {icons.map(([Icon, color]) => <Icon key={color} size={38} color={color} trigger="parent" />)}
          </div>
        </div>
      </div>
    </TurboPanel>
  );
}

function ImagesVisual() {
  const photo = 'relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-[linear-gradient(180deg,#ff9a6b,#ff5c8a_45%,#5b2a86)] ring-1 ring-white/15';
  return (
    <TurboPanel>
      <div className="grid w-[76%] grid-cols-2 gap-3">
        {(['WebP', 'Original'] as const).map((label) => (
          <div key={label} className="flex flex-col items-center gap-2">
            <div className={photo}>
              <div className={cn('absolute inset-0', label === 'WebP' && 'blur-[3px] saturate-75')}>
                <span className="absolute top-[22%] left-1/2 size-10 -translate-x-1/2 rounded-full bg-[#ffe08a]" />
                <span className="absolute inset-x-0 bottom-0 h-[38%] rounded-t-[50%] bg-[#2b1450]" />
              </div>
            </div>
            <span className={cn('rounded-full px-2 py-0.5 text-caption font-semibold', label === 'Original' ? 'turbo-fill' : 'bg-white/12 text-white/70 line-through')}>{label}</span>
          </div>
        ))}
      </div>
    </TurboPanel>
  );
}

function BadgeVisual() {
  return (
    <TurboPanel>
      <div className="w-[62%] overflow-hidden rounded-xl bg-[#1b1530] ring-1 ring-white/15">
        <div className="turbo-fill h-12" />
        <div className="flex flex-col gap-2 px-4 pb-4">
          <span className="-mt-7 size-14 rounded-full bg-[linear-gradient(135deg,#7ad7ff,#7a5cff)] ring-4 ring-[#1b1530]" />
          <span className="flex items-center gap-2">
            <span className="text-body font-bold">Você</span>
            <span className="flex rounded-md bg-white/10 p-0.5"><BadgeIcon id="turbo" size={20} trigger="parent" /></span>
          </span>
          <span className="h-2 w-3/4 rounded-full bg-white/12" />
          <span className="h-2 w-1/2 rounded-full bg-white/12" />
        </div>
      </div>
      <Gem size={64} color="#FF7AD9" trigger="parent" className="absolute top-3 right-4" />
    </TurboPanel>
  );
}

const visuals = (sizes: TurboSizes): Record<TurboPerk['feature'], ReactNode> => ({
  nameStyle: <NameStyleVisual />,
  profileTheme: <ProfileThemeVisual />,
  uploads: <UploadsVisual sizes={sizes} />,
  streamQuality: <StreamVisual />,
  expressions: <ExpressionsVisual />,
  uncompressed: <ImagesVisual />,
  badge: <BadgeVisual />,
});

/** What Turbo gives, one card per perk: the profile's two first and wide, then the rest, two side by side
 * in the middle and the badge wide again at the end. */
export function TurboBestOf({ id, sizes }: { id: string; sizes: TurboSizes }) {
  const perks = turboPerks(sizes);
  const pictures = visuals(sizes);
  const card = (perk: TurboPerk, layout: 'left' | 'right' | 'stacked') => (
    <FeatureCard key={perk.feature} title={perk.title} body={perk.detail} visual={pictures[perk.feature]} layout={layout} />
  );
  const [nameStyle, profileTheme, uploads, stream, expressions, images, badge] = perks;
  return (
    <TurboSection id={id} title={`Melhor do ${TURBO_NAME}`}>
      <div className="flex flex-col gap-6">
        {nameStyle && card(nameStyle, 'left')}
        {profileTheme && card(profileTheme, 'right')}
        {uploads && card(uploads, 'left')}
        {stream && card(stream, 'right')}
        <div className="grid gap-6 md:grid-cols-2">
          {expressions && card(expressions, 'stacked')}
          {images && card(images, 'stacked')}
        </div>
        {badge && card(badge, 'left')}
      </div>
    </TurboSection>
  );
}

const COSTS: readonly { icon: KubaiIconComponent; color: string; title: string; detail: string }[] = [
  { icon: Server, color: '#7AD7FF', title: 'Servidores', detail: 'Onde suas conversas acontecem, 24 horas por dia.' },
  { icon: Database, color: '#C9A6FF', title: 'Armazenamento', detail: 'Cada arquivo, imagem e figurinha que você envia.' },
  { icon: VideoCall, color: '#FF7AD9', title: 'Chamadas', detail: 'Voz, vídeo e transmissão de tela.' },
];

/** Why Turbo exists: what it pays for. */
export function TurboWhy({ id }: { id: string }) {
  return (
    <TurboSection id={id} title={`Por que o ${TURBO_NAME} existe`}>
      <FeatureCard
        layout="left"
        title="Mantenha o Overcord no ar"
        body={TURBO_WHY}
        visual={(
          <TurboPanel className="aspect-auto py-6">
            <ul className="flex w-[86%] flex-col gap-2.5">
              {COSTS.map(({ icon: Icon, color, title, detail }) => (
                <li key={title} className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5 ring-1 ring-white/10">
                  <Icon size={40} color={color} trigger="parent" className="flex-none" />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-label font-semibold">{title}</span>
                    <span className="text-caption text-white/70">{detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </TurboPanel>
        )}
      />
    </TurboSection>
  );
}
