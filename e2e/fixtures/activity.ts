import type { BrowserContext, Page } from '@playwright/test';

type Activity = { key: string; name: string; kind: 'playing' | 'using'; startedAt: number };

/** Report activity over the page's authenticated Socket.IO connection. The test
 * client resends the report when the transport reconnects after a restart. */
export async function installActivityReporter(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    let activity: Activity | null = null;
    let socket: WebSocket | null = null;
    let welcomed = false;
    const send = WebSocket.prototype.send;
    const flush = () => {
      if (welcomed && socket?.readyState === WebSocket.OPEN) {
        const report = activity ? { ...activity, icon: null } : null;
        send.call(socket, `42${JSON.stringify(['activity-set', { t: 'activity-set', activity: report }])}`);
      }
    };
    const receive = (data: unknown) => {
      if (typeof data !== 'string' || !data.split('\x1e').some((packet) => packet.startsWith('42["welcome",'))) return;
      welcomed = true;
      if (activity) flush();
    };
    const xhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (...args: Parameters<XMLHttpRequest['send']>) {
      this.addEventListener('load', () => {
        if (this.responseURL.includes('/ws/?') && this.responseURL.includes('transport=polling')) receive(this.response);
      }, { once: true });
      xhrSend.apply(this, args);
    };

    WebSocket.prototype.send = function (this: WebSocket, data: Parameters<WebSocket['send']>[0]) {
      send.call(this, data);
      if (data === '5' && new URL(this.url).pathname === '/ws/') {
        socket = this;
        this.addEventListener('message', (event) => receive(event.data));
        this.addEventListener('close', () => {
          if (socket !== this) return;
          socket = null;
          welcomed = false;
        }, { once: true });
        if (activity) flush();
      }
    };

    (window as unknown as { __setActivity: (value: Activity | null) => void }).__setActivity = (value) => {
      activity = value;
      flush();
    };
  });
}

export function setActivity(page: Page, activity: Activity | null) {
  return page.evaluate((value) => (window as unknown as { __setActivity: (next: typeof value) => void }).__setActivity(value), activity);
}
