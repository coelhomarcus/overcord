import { ArrowClockwiseIcon, ArrowSquareOutIcon, CheckCircleIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsRow, SettingsRowList, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { useDesktopSettings } from './useDesktopSettings';
import type { UpdateCheckState } from './useDesktopSettings';
import type { DesktopSettingsSnapshot } from '@/shared/desktop';

/** Settings that belong to the desktop app itself, not the account: they live on this computer. */
export function DesktopSettings() {
  const { settings, change, check, checkForUpdates, applyUpdate } = useDesktopSettings();
  if (!settings) return null;

  return (
    <SettingsSections>
      {settings.startAtLogin.available && (
        <SettingsSection id="desktop-startup" title="Inicialização">
          <SettingsRowList>
            <SettingsRow label="Iniciar com o computador" description="Abre o Overcord quando você entra no sistema.">
              <Switch size="lg" checked={settings.startAtLogin.enabled} onCheckedChange={(enabled) => change({ startAtLogin: enabled })} aria-label="Iniciar com o computador" />
            </SettingsRow>
            <SettingsRow label="Iniciar minimizado" description="Ao iniciar com o computador, o Overcord fica na bandeja do sistema até você abri-lo." disabled={!settings.startAtLogin.enabled}>
              <Switch size="lg" checked={settings.startMinimized} disabled={!settings.startAtLogin.enabled} onCheckedChange={(enabled) => change({ startMinimized: enabled })} aria-label="Iniciar minimizado" />
            </SettingsRow>
          </SettingsRowList>
        </SettingsSection>
      )}

      <SettingsSection id="desktop-window" title="Janela">
        <SettingsRow label="Manter aberto ao fechar a janela" description="O Overcord continua na bandeja do sistema e você segue recebendo mensagens e chamadas. Desligado, fechar a janela encerra o app.">
          <Switch size="lg" checked={settings.closeToTray} onCheckedChange={(enabled) => change({ closeToTray: enabled })} aria-label="Manter aberto ao fechar a janela" />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection id="desktop-updates" title="Atualizações">
        <SettingsRow label={`Versão ${settings.version}`} description={<UpdateStatusLine settings={settings} check={check} />}>
          <UpdateAction settings={settings} check={check} onCheck={checkForUpdates} onApply={applyUpdate} />
        </SettingsRow>
      </SettingsSection>
    </SettingsSections>
  );
}

function UpdateStatusLine({ settings, check }: { settings: DesktopSettingsSnapshot; check: UpdateCheckState }) {
  const { mode, status } = settings.update;
  if (mode === 'off') return <>Esta versão não procura atualizações.</>;
  if (status.kind === 'downloaded') return <>{`A versão ${status.version} está pronta para instalar.`}</>;
  if (status.kind === 'available') return <>{`A versão ${status.version} está disponível.`}</>;
  if (status.kind === 'downloading') return <span aria-live="polite">{`Baixando a versão ${status.version}… ${status.percent}%`}</span>;
  switch (check.kind) {
    case 'checking': return <span aria-live="polite">Procurando atualizações…</span>;
    case 'up-to-date': return <span aria-live="polite" className="inline-flex items-center gap-1 text-green"><CheckCircleIcon size={14} weight="fill" aria-hidden />Você está na versão mais recente.</span>;
    case 'update': return <span aria-live="polite">{`Baixando a versão ${check.version}. Ela será instalada quando o Overcord reiniciar.`}</span>;
    case 'failed': return <span role="alert" className="text-red-text">Não foi possível procurar atualizações.</span>;
    default: return <>{mode === 'install' ? 'As atualizações são baixadas sozinhas e instaladas quando o Overcord reinicia.' : 'Quando houver uma versão nova, o Overcord avisa e abre a página para baixar.'}</>;
  }
}

function UpdateAction({ settings, check, onCheck, onApply }: {
  settings: DesktopSettingsSnapshot;
  check: UpdateCheckState;
  onCheck: () => void;
  onApply: () => void;
}) {
  const { mode, status } = settings.update;
  if (mode === 'off') return null;
  if (status.kind === 'downloaded') return <Button type="button" onClick={onApply}><ArrowClockwiseIcon size={16} />Reiniciar e atualizar</Button>;
  if (status.kind === 'available') return <Button type="button" onClick={onApply}><ArrowSquareOutIcon size={16} />{`Baixar a versão ${status.version}`}</Button>;
  return (
    <Button type="button" variant="outline" disabled={check.kind === 'checking'} onClick={onCheck}>
      Procurar atualizações
    </Button>
  );
}
