/** The colour of a state, drawn as a tinted pill with a dot (Badge) or a tinted radio pill (AdminStatusPicker). */
const TONES: Record<string, string> = {
  active: 'var(--color-green)',
  resolved: 'var(--color-green)',
  suspended: 'var(--color-red)',
  failed: 'var(--color-red)',
  open: 'var(--color-yellow)',
  reviewing: 'var(--color-blue)',
  approved: 'var(--color-green)',
  declined: 'var(--color-red)',
  in_progress: 'var(--color-blue)',
  admin: 'var(--color-text-strong)',
};

/** The colour a state is drawn in, when it has one. */
export const statusTone = (value: string): string | undefined => TONES[value];
