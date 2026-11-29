import { useRoom } from '@/state/RoomContext';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsRow, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { TurboBadge } from '@/features/turbo/TurboBadge';
import { useHasTurbo } from '@/features/turbo/useTurbo';

export function ChatSettings() {
  const { compressImagesDefault, setCompressImagesDefault } = useRoom('compressImagesDefault', 'setCompressImagesDefault');
  const hasTurbo = useHasTurbo();
  return (
    <SettingsSections>
      <SettingsSection id="uploads" title="Imagens e arquivos">
        {hasTurbo ? (
          <SettingsRow label="Compactar imagens por padrão" description="Reduz o tamanho antes de enviar. Vale para novos anexos a partir de agora. Um que você já preparou não é reprocessado.">
            <Switch size="lg" checked={compressImagesDefault} onCheckedChange={setCompressImagesDefault} aria-label="Compactar imagens por padrão" />
          </SettingsRow>
        ) : (
          <SettingsRow
            label={<span className="inline-flex flex-wrap items-center gap-2">Compactar imagens por padrão <TurboBadge feature="uncompressed" /></span>}
            description="Sem o Turbo, as imagens são sempre compactadas antes de enviar. Com ele, você escolhe enviar a foto como ela é."
          >
            {/* the account's own choice is kept for when Turbo comes back */}
            <Switch size="lg" checked disabled aria-label="Compactar imagens por padrão (sempre ligado sem o Turbo)" />
          </SettingsRow>
        )}
      </SettingsSection>
    </SettingsSections>
  );
}
