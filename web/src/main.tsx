import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { installGlobalErrorHandlers } from '@/shared/lib/logger';
import { followLanguage } from '@/shared/i18n';
import './styles/index.css';
import { followAppearance } from '@/features/settings/appearancePreferences';
import { followColorTheme } from '@/features/settings/useColorThemePreference';
import { removeRetiredServiceWorker } from '@/shared/lib/retiredServiceWorker';

// Hover an element and press ⌘C / Ctrl+C to copy its source for the agent.
// Vite drops this from production builds (`import.meta.env.DEV`).
if (import.meta.env.DEV) {
  void import('react-grab');
}

installGlobalErrorHandlers();
followLanguage();
followColorTheme();
followAppearance();

// The app no longer ships a service worker. A browser that installed the old one keeps it (and its
// push subscription) until a page removes it, because the missing /sw.js only fails its update check.
void removeRetiredServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
