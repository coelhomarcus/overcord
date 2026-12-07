import { useTranslation } from 'react-i18next';
import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { SettingsRow } from '@/shared/ui/settings-layout';
import { AUTO_IDLE_OPTIONS, setAutoIdleMinutes, useAutoIdleMinutes, type AutoIdleMinutes } from './autoIdlePreference';
import { plural } from '@/shared/lib/plural';

export function AutoIdleSetting() {
  const { t: translateUi } = useTranslation('status');
  const minutes = useAutoIdleMinutes();
  const id = useId();
  const labelFor = (value: AutoIdleMinutes) => (value === 0 ? translateUi('never') : plural(value, translateUi('afterValueMinute', { value }), translateUi('afterValueMinutes', { value })));
  return (
    <SettingsRow label={translateUi('stayAwayAutomatically')} description={translateUi('afterAWhileWithoutUsingThisDeviceYouAppearAsMissing')} htmlFor={id}>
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
