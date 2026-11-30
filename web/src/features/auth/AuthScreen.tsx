import { useEffect, useState } from 'react';
import type { PendingSignup } from '@/shared/api/api';
import { useAuth } from '@/state/AuthContext';
import { AuthBackdrop, AuthCard } from './AuthLayout';
import { ConfirmEmailStep } from './ConfirmEmailStep';
import { LoginScreen } from './LoginScreen';
import { forgetPendingSignup, hasPendingSignup } from './pendingSignup';
import { RecoveryScreen } from './RecoveryScreen';
import { EMPTY_REGISTER_DRAFT, type RegisterDraft } from './registerDraft';
import { RegisterScreen } from './RegisterScreen';

type AuthView = 'login' | 'register' | 'recovery';

/** A sign-up waiting for its email, and whether it came from the form on this page (which "Corrigir e-mail"
 * goes back to) or was found again (a reload, a login with its password). */
interface WaitingSignup { pending: PendingSignup; fromForm: boolean }

/** Everything a signed-out person sees: sign in, create an account, confirm its email, recover a password. */
export function AuthScreen() {
  const { checkSignup } = useAuth();
  const [view, setView] = useState<AuthView>('login');
  const [draft, setDraft] = useState<RegisterDraft>(EMPTY_REGISTER_DRAFT);
  const [signup, setSignup] = useState<WaitingSignup | null>(null);

  // a reload, or a new tab, while a sign-up waits: back to its screen (or straight in, if it was confirmed)
  useEffect(() => {
    if (!hasPendingSignup()) return;
    let active = true;
    checkSignup().then((result) => {
      if (!active || result === 'signedIn') return;
      if (result === null) forgetPendingSignup();
      else setSignup((current) => current ?? { pending: result, fromForm: false });
    }).catch(() => { /* offline: signing in with the password finds the sign-up too */ });
    return () => { active = false; };
  }, [checkSignup]);

  return (
    <AuthBackdrop>
      {signup ? (
        <AuthCard>
          <ConfirmEmailStep
            signup={signup.pending}
            onEditEmail={signup.fromForm ? () => { setSignup(null); setView('register'); } : undefined}
            onBack={() => { setSignup(null); setView('login'); }}
          />
        </AuthCard>
      ) : (
        <>
          {view === 'login' && (
            <LoginScreen
              onRegister={() => setView('register')}
              onForgotPassword={() => setView('recovery')}
              onPendingSignup={(pending) => setSignup({ pending, fromForm: false })}
            />
          )}
          {view === 'register' && (
            <RegisterScreen
              draft={draft}
              onDraftChange={setDraft}
              onLogin={() => setView('login')}
              onPendingSignup={(pending) => setSignup({ pending, fromForm: true })}
            />
          )}
          {view === 'recovery' && <RecoveryScreen onBack={() => setView('login')} />}
        </>
      )}
    </AuthBackdrop>
  );
}
