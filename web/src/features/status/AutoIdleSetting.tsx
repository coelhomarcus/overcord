import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { SettingsRow } from '@/shared/ui/settings-layout';
import { AUTO_IDLE_OPTIONS, setAutoIdleMinutes, useAutoIdleMinutes, type AutoIdleMinutes } from './autoIdlePreference';
import { plural } from '@/shared/lib/plural';

export function AutoIdleSetting() {
  const minutes = useAutoIdleMinutes();
  const id = useId();
  const labelFor = (value: AutoIdleMinutes) => (value === 0 ? 'Nunca' : plural(value, `Após ${value} minuto`, `Após ${value} minutos`));
  return (
    <SettingsRow label="Ficar ausente automaticamente" description="Depois de um tempo sem usar este dispositivo, você aparece como ausente. Vale só para este navegador, e só enquanto seu status for Disponível." htmlFor={id}>
      <Select value={String(minutes)} onValueChange={(value) => { if (value != null) setAutoIdleMinutes(Number(value) as AutoIdleMinutes); }}>
        <SelectTrigger id={id} className="h-10 w-48 text-body">
          <SelectValue>{() => labelFor(minutes)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {AUTO_IDLE_OPTIONS.map((value) => <SelectItem key={value} value={String(value)}>{labelFor(value)}</SelectItem>)}
        </SelectContent>
      </Select>
    </SettingsRow>
  );
}
