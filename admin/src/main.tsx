import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { MotionConfig } from 'motion/react';
import { AdminApp } from '@/app/AdminApp';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { installGlobalErrorHandlers } from '@/shared/lib/logger';
import { TooltipProvider } from '@/shared/ui/primitives/tooltip';
import { followLanguage } from '@/shared/i18n';
import './styles/admin.css';

installGlobalErrorHandlers();
followLanguage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <BrowserRouter>
            <AdminApp />
          </BrowserRouter>
        </TooltipProvider>
      </MotionConfig>
    </ErrorBoundary>
  </StrictMode>,
);
