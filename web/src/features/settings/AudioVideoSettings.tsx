import { HeadphonesIcon, MicrophoneIcon, VideoCameraIcon } from '@/shared/ui/icons';
import { Track } from 'livekit-client';
import type { LocalAudioTrack } from 'livekit-client';
import { useRoom } from '@/state/RoomContext';
import { logger } from '@/shared/lib/logger';
import { Slider } from '@/shared/ui/primitives/slider';
import { Switch } from '@/shared/ui/primitives/switch';
import { setAudioPreference, useAudioPreferences } from '@/features/calls/audioPreferences';
import type { InputProfile } from '@/features/calls/audioPreferences';
import { applyInputGain } from '@/features/calls/inputGain';
import { applyInputProfile } from '@/features/calls/inputProfile';
import { CameraPreview, DeviceSelect, MicTest, SpeakerTestLink } from './DevicePicker';
import { SettingsDivider, SettingsRadioGroup, SettingsRow, SettingsSection, SettingsSections, SettingsSubheading } from '@/shared/ui/settings-layout';
import { useMediaDevices } from './useMediaDevices';
import type { MediaDevicesStatus } from './useMediaDevices';
import { INPUT_PROFILE_TEXT } from '@/features/calls/callText';

const log = logger.child({ component: 'av-settings' });
const INPUT_PROFILES: InputProfile[] = ['voice-isolation', 'studio'];

/** A test asks for the permission itself, so only a browser that can't or
 * won't give it (or a list still being read) keeps the button off. */
function canTest(status: MediaDevicesStatus): boolean {
  return status === 'ready' || status === 'permission-needed';
}

function VolumeField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const percent = Math.round(value * 100);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-body font-medium text-text-primary">{label}</span>
        <span className="text-label tabular-nums text-text-muted">{percent}%</span>
      </div>
      <Slider
        aria-label={label}
        value={[percent]}
        onValueChange={(v) => onChange((Array.isArray(v) ? (v[0] ?? 0) : (v as number)) / 100)}
        min={0}
        max={100}
      />
    </div>
  );
}

export function AudioVideoSettings() {
  const {
    livekitRoom, mirrorCameraPreview, setMirrorCameraPreview,
    showTileBanners, setShowTileBanners, showStats, setShowStats, hideAudioOnlyTiles, setHideAudioOnlyTiles,
  } = useRoom('livekitRoom', 'mirrorCameraPreview', 'setMirrorCameraPreview', 'showTileBanners', 'setShowTileBanners', 'showStats', 'setShowStats', 'hideAudioOnlyTiles', 'setHideAudioOnlyTiles');
  const mic = useMediaDevices(livekitRoom, 'audioinput');
  const speaker = useMediaDevices(livekitRoom, 'audiooutput');
  const camera = useMediaDevices(livekitRoom, 'videoinput');
  const { inputVolume, outputVolume, inputProfile } = useAudioPreferences();

  // Same as the call's own menus: saved for the next call, and applied to the
  // one in progress right away.
  function changeInputVolume(value: number) {
    setAudioPreference('inputVolume', value);
    const track = livekitRoom.localParticipant.getTrackPublication(Track.Source.Microphone)?.track as LocalAudioTrack | undefined;
    if (track) applyInputGain(track, value).catch((err) => log.warn('Failed to apply the input volume', { err: String(err) }));
  }
  function changeInputProfile(profile: InputProfile) {
    setAudioPreference('inputProfile', profile);
    applyInputProfile(livekitRoom, profile).catch((err) => log.warn('Failed to apply the input profile', { err: String(err) }));
  }

  return (
    <SettingsSections>
      <SettingsSection id="voice" title="Voz" description="Os dispositivos, os volumes e o perfil de entrada ficam salvos só neste dispositivo.">
        <div className="grid grid-cols-1 gap-x-6 gap-y-6 @[560px]:grid-cols-2">
          <DeviceSelect label="Microfone" devices={mic} icon={<MicrophoneIcon size={18} />} />
          <DeviceSelect label="Alto-falante" devices={speaker} icon={<HeadphonesIcon size={18} />} />
          <VolumeField label="Volume do microfone" value={inputVolume} onChange={changeInputVolume} />
          <VolumeField label="Volume do alto-falante" value={outputVolume} onChange={(value) => setAudioPreference('outputVolume', value)} />
        </div>
        <MicTest deviceId={mic.activeDeviceId} disabled={!canTest(mic.status)} onStarted={mic.status === 'permission-needed' ? () => void mic.requestPermission() : undefined} />
        <p className="text-label text-text-muted">
          A troca vale na hora, mesmo durante uma chamada.{' '}
          {speaker.status === 'ready' && <SpeakerTestLink deviceId={speaker.activeDeviceId} />}
        </p>
        <SettingsDivider />
        <div id="input-profile" tabIndex={-1} className="flex scroll-mt-10 flex-col gap-4 outline-none">
          <SettingsSubheading>Perfil de entrada</SettingsSubheading>
          <SettingsRadioGroup
            label="Perfil de entrada"
            value={inputProfile}
            onChange={changeInputProfile}
            options={INPUT_PROFILES.map((profile) => ({
              value: profile,
              label: INPUT_PROFILE_TEXT[profile].label,
              description: INPUT_PROFILE_TEXT[profile].description,
            }))}
          />
        </div>
      </SettingsSection>

      <SettingsSection id="video" title="Vídeo">
        <DeviceSelect label="Câmera" devices={camera} icon={<VideoCameraIcon size={18} />} />
        <CameraPreview deviceId={camera.activeDeviceId} mirrored={mirrorCameraPreview} disabled={!canTest(camera.status)} onStarted={camera.status === 'permission-needed' ? () => void camera.requestPermission() : undefined} />
        <SettingsRow label="Espelhar minha câmera" description="Só a sua prévia fica espelhada; quem assiste vê a imagem normal.">
          <Switch size="lg" checked={mirrorCameraPreview} onCheckedChange={setMirrorCameraPreview} aria-label="Espelhar minha câmera" />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection id="calls" title="Chamadas">
        <SettingsRow label="Mostrar banners dos participantes" description="Exibe o banner do perfil como fundo dos cartões da chamada.">
          <Switch size="lg" checked={showTileBanners} onCheckedChange={setShowTileBanners} aria-label="Mostrar banners nos tiles" />
        </SettingsRow>
        <SettingsRow label="Ocultar participantes sem vídeo" description="Some com os cartões de quem só está no áudio, deixando o palco só para quem está com câmera ou tela ligada.">
          <Switch size="lg" checked={hideAudioOnlyTiles} onCheckedChange={setHideAudioOnlyTiles} aria-label="Ocultar participantes sem vídeo" />
        </SettingsRow>
        <SettingsRow label="Mostrar estatísticas" description="Bitrate e tempo no ar no menu de cada transmissão.">
          <Switch size="lg" checked={showStats} onCheckedChange={setShowStats} aria-label="Mostrar estatísticas" />
        </SettingsRow>
      </SettingsSection>
    </SettingsSections>
  );
}
