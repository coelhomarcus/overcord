import { CheckCircleIcon, CircleNotchIcon, ShieldCheckIcon, WarningCircleIcon } from '@/shared/ui/icons';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';

import { useAuth } from '@/state/AuthContext';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { ApiError, changeUsername } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { MAX_USERNAME_LEN, MIN_USERNAME_LEN, usernameProblem } from '@/features/auth/credentialRules';
import { FloatingBar } from '@/shared/FloatingBar';
import { useSaveBar } from '@/shared/hooks/useSaveBar';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { SETTINGS_ACTION_BUTTON, SETTINGS_INLINE_PANEL, SettingsRow } from '@/shared/ui/settings-layout';
import { useUsernameAvailability } from './useUsernameAvailability';

function describeSaveError(err: unknown): string {
  if (err instanceof ApiError && err.code === ERROR_CODES.username_taken) return 'Esse nome de usuário já está em uso.';
  if (err instanceof ApiError && err.code === ERROR_CODES.invalid_username) {
    return `Use de ${MIN_USERNAME_LEN} a ${MAX_USERNAME_LEN} caracteres: letras, números, . _ -`;
  }
  return describeApiError(err, 'Não foi possível alterar o nome de usuário. Tente de novo.');
}

/** The login name, changed in place: what is typed is checked for availability as it is typed, and the change
 * is saved through the floating bar with the current password. Sessions stay signed in; the new name is what
 * signs in from then on. */
export function UsernameSettings() {
  const { dispatch } = useRoom('dispatch');
  const state = useRoomState('me');
  const { refresh } = useAuth();
  const current = state.me.name;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [password, setPassword] = useState('');
  const messageId = useId();
  const name = draft.trim();
  const dirty = open && name !== current;
  const availability = useUsernameAvailability(open ? draft : '', current);
  const bar = useSaveBar({ username: name }, dirty);
  // A failed check (rate limited, offline) does not block the save: the server checks the name again anyway.
  const canSave = dirty && (availability.status === 'available' || availability.status === 'error') && password.length > 0;

  function startEdit() {
    setDraft(current);
    setPassword('');
    bar.clearError();
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setDraft('');
    setPassword('');
    bar.clearError();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    await bar.save(async () => {
      try {
        const { user } = await changeUsername(name, password);
        dispatch({ type: 'SET_LOCAL_USERNAME', name: user.username });
        setOpen(false);
        setPassword('');
        void refresh();
      } catch (err) {
        if (err instanceof ApiError && err.code === ERROR_CODES.username_taken) availability.markTaken(name);
        throw err;
      }
    }, describeSaveError);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      <SettingsRow label="Nome de usuário" description="Usado para entrar na conta e para te mencionarem com @.">
        {state.me.role === 'admin' && (
          <span className="flex w-fit items-center gap-1 rounded-sm bg-primary/15 px-1.5 py-0.5 text-caption font-medium text-accent-text">
            <ShieldCheckIcon size={16} aria-hidden /> Admin
          </span>
        )}
        <span className="select-text break-all text-body font-medium text-text-primary">{current}</span>
        {!open && (
          <Button type="button" variant="secondary" size="lg" className={SETTINGS_ACTION_BUTTON} aria-label="Editar nome de usuário" onClick={startEdit}>
            Editar
          </Button>
        )}
      </SettingsRow>
      {open && (
        <div className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <div>
            <Label htmlFor="accountUsername" className="text-label text-text-muted">Novo nome de usuário</Label>
            <Input
              id="accountUsername"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              maxLength={MAX_USERNAME_LEN}
              value={draft}
              aria-describedby={messageId}
              aria-invalid={availability.status === 'invalid' || availability.status === 'taken' || undefined}
              onChange={(event) => { setDraft(event.target.value); bar.clearError(); }}
            />
            <p id={messageId} aria-live="polite" className="mt-1.5 min-h-5 text-label">
              <AvailabilityMessage status={availability.status} error={availability.error} name={name} />
            </p>
          </div>
          <div>
            <Label htmlFor="accountUsernamePassword" className="text-label text-text-muted">Senha atual</Label>
            <Input
              id="accountUsernamePassword"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => { setPassword(event.target.value); bar.clearError(); }}
            />
          </div>
          <p className="text-label text-text-muted">Você continua conectado em todos os dispositivos. No próximo login, entre com o novo nome.</p>
          <Button type="button" variant="ghost" size="sm" className="w-fit" disabled={bar.status === 'saving'} onClick={close}>
            <span>Cancelar</span>
          </Button>
        </div>
      )}
      <FloatingBar
        open={bar.visible}
        label="Nome de usuário"
        status={bar.status}
        error={bar.error}
        saveDisabled={!canSave}
        onReset={dirty ? () => { setDraft(current); bar.clearError(); } : undefined}
      />
    </form>
  );
}

function AvailabilityMessage({ status, error, name }: { status: ReturnType<typeof useUsernameAvailability>['status']; error: string | null; name: string }) {
  switch (status) {
    case 'checking':
      return (
        <span className="flex items-center gap-1.5 text-text-muted">
          <CircleNotchIcon size={16} className="animate-spin" aria-hidden /> Verificando disponibilidade…
        </span>
      );
    case 'available':
      return (
        <span className="flex items-center gap-1.5 text-green">
          <CheckCircleIcon size={16} aria-hidden /> {`${name} está disponível.`}
        </span>
      );
    case 'taken':
      return (
        <span className="flex items-center gap-1.5 text-red-text">
          <WarningCircleIcon size={16} className="text-red" aria-hidden /> Esse nome de usuário já está em uso.
        </span>
      );
    case 'invalid':
      // what to fix, as the sign-up says it: the accent to take off, the space, the character not allowed
      return (
        <span className="flex items-center gap-1.5 text-red-text">
          <WarningCircleIcon size={16} className="text-red" aria-hidden />
          {usernameProblem(name, true) ?? `Use de ${MIN_USERNAME_LEN} a ${MAX_USERNAME_LEN} caracteres: letras, números, . _ -`}
        </span>
      );
    case 'error':
      return <span className="text-red-text">{error}</span>;
    default:
      return <span className="text-text-muted">{`De ${MIN_USERNAME_LEN} a ${MAX_USERNAME_LEN} caracteres: letras, números, . _ -`}</span>;
  }
}
