import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { DownloadsSettings } from '@/features/settings/DownloadsSettings';
import { startInstallPromptCapture } from '@/features/install/installPrompt';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/142.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const originalUserAgent = navigator.userAgent;

function useUserAgent(ua: string) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
}

function renderPage() {
  return renderWithRoom(<MemoryRouter><DownloadsSettings /></MemoryRouter>);
}

const card = (name: string) => screen.getByRole('article', { name });

let stopCapture: () => void;
beforeEach(() => {
  useUserAgent(WINDOWS);
  stopCapture = startInstallPromptCapture();
});

afterEach(() => {
  stopCapture();
  useUserAgent(originalUserAgent);
});

describe('DownloadsSettings', () => {
  it('opens the browser\'s install dialog', async () => {
    useUserAgent(ANDROID);
    const prompt = vi.fn().mockResolvedValue(undefined);
    renderPage();
    const web = card('Web app');
    expect(within(web).getByText(/Este navegador não oferece a instalação/)).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) }));
    });
    await userEvent.setup().click(within(web).getByRole('button', { name: 'Instalar web app' }));
    expect(prompt).toHaveBeenCalledOnce();

    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(within(web).getByText('O web app está instalado neste aparelho.')).toBeInTheDocument();
  });

  it('walks an iPhone through Add to Home Screen', () => {
    useUserAgent(IPHONE);
    renderPage();
    const steps = within(card('Web app')).getAllByRole('listitem').map((item) => item.textContent);
    expect(steps).toEqual(expect.arrayContaining(['1Toque em Compartilhar', '2Escolha “Adicionar à Tela de Início”', '3Toque em Adicionar']));
  });
});
