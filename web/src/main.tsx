import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { installGlobalErrorHandlers } from '@/shared/lib/logger';
import { followLanguage } from '@/shared/i18n';
import './styles/index.css';
import { followAppearance } from '@/features/settings/appearancePreferences';
import { followColorTheme } from '@/features/settings/useColorThemePreference';

// Hover an element and press ⌘C / Ctrl+C to copy its source for the agent.
// Vite drops this from production builds (`import.meta.env.DEV`).
if (import.meta.env.DEV) {
  void import('react-grab');
}

installGlobalErrorHandlers();
followLanguage();
// Keep automatic install prompts off while the manifest serves existing app integrations.
window.addEventListener('beforeinstallprompt', (event) => event.preventDefault());
followColorTheme();
followAppearance();

// Register on load only in a build. In dev, opening notification settings can
// register it for an explicit Push test without putting it in every Vite tab.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
