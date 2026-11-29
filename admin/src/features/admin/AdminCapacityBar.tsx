import { capacityLevel } from './chartScale';

const FILL = { normal: 'bg-accent-primary', warning: 'bg-state-warning', critical: 'bg-state-critical' } as const;

export function AdminCapacityBar({ value, max, label, valueText }: {
  value: number;
  max: number;
  label?: string;
  valueText?: string;
}) {
  if (!(max > 0)) return null;
  const bounded = Math.max(0, Math.min(value, max));
  const percent = (bounded / max) * 100;
  const accessibility = label
    ? { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': bounded, 'aria-valuetext': valueText }
    : { 'aria-hidden': true };

  return (
    <div {...accessibility} className="h-3 overflow-hidden rounded-[4px] bg-chart-rest">
      <div
        className={`admin-hatch h-full rounded-[4px] ${FILL[capacityLevel(value / max)]}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
