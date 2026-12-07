import { useTranslation } from 'react-i18next';
import { useRoom } from '@/state/RoomContext';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsRow, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { TurboBadge } from '@/features/turbo/TurboBadge';
import { useHasTurbo } from '@/features/turbo/useTurbo';

export function ChatSettings() {
  const { t: translateUi } = useTranslation('settingsUi');
  const { compressImagesDefault, setCompressImagesDefault } = useRoom('compressImagesDefault', 'setCompressImagesDefault');
  const hasTurbo = useHasTurbo();
  return (
    <SettingsSections>
      <SettingsSection id="uploads" title={translateUi('imagesAndFiles')}>
        {hasTurbo ? (
          <SettingsRow label={translateUi('compactImagesByDefault')} description={translateUi('reducesTheSizeBeforeUploadingAppliesToNewAttachmentsFromNow')}>
            <Switch size="lg" checked={compressImagesDefault} onCheckedChange={setCompressImagesDefault} aria-label={translateUi('compactImagesByDefault')} />
          </SettingsRow>
        ) : (
          <SettingsRow
            label={<span className="inline-flex flex-wrap items-center gap-2">{translateUi('compactImagesByDefault')} <TurboBadge feature="uncompressed" /></span>}
            description={translateUi('withoutTurboImagesAreAlwaysCompressedBeforeUploadingWithItYou')}
          >
            {/* the account's own choice is kept for when Turbo comes back */}
            <Switch size="lg" checked disabled aria-label={translateUi('compactImagesByDefaultAlwaysOnWithoutTurbo')} />
          </SettingsRow>
        )}
      </SettingsSection>
    </SettingsSections>
  );
}
