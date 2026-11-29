import { useRoom } from '@/state/RoomContext';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsRow, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';

export function ChatSettings() {
  const { compressImagesDefault, setCompressImagesDefault } = useRoom('compressImagesDefault', 'setCompressImagesDefault');
  return (
    <SettingsSections>
      <SettingsSection id="uploads" title="Imagens e arquivos">
        <SettingsRow label="Compactar imagens por padrão" description="Reduz o tamanho antes de enviar. Vale para novos anexos a partir de agora. Um que você já preparou não é reprocessado.">
          <Switch size="lg" checked={compressImagesDefault} onCheckedChange={setCompressImagesDefault} aria-label="Compactar imagens por padrão" />
        </SettingsRow>
      </SettingsSection>
    </SettingsSections>
  );
}
