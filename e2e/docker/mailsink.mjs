// A stand-in for Resend in the end-to-end stack. The app sends here (RESEND_API_URL) exactly what it
// would send to Resend; specs read the messages back to type the codes they carry. Nothing leaves the
// machine, and the messages live only in this process.
//
// It also stands in for Have I Been Pwned's range API (PWNED_PASSWORDS_URL), where BREACHED_PASSWORD is the
// one known breach, so a spec can see a breached password refused.
import crypto from 'node:crypto';
import http from 'node:http';

const BREACHED_PASSWORD = 'senha-vazada-e2e';
const BREACHED_SHA1 = crypto.createHash('sha1').update(BREACHED_PASSWORD).digest('hex').toUpperCase();

const messages = [];
// A provider outage for one address: the first send to an address starting with FAIL_ONCE_PREFIX is refused with
// a 503, and every later one goes through, so a spec can see a sign-up survive a failed email and resend it.
const FAIL_ONCE_PREFIX = 'falha-uma-vez-';
const failedOnce = new Set();

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://mailsink');
  if (req.method === 'POST' && url.pathname === '/emails') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const mail = JSON.parse(body);
        const first = Array.isArray(mail.to) ? String(mail.to[0] ?? '') : '';
        if (first.startsWith(FAIL_ONCE_PREFIX) && !failedOnce.has(first)) {
          failedOnce.add(first);
          res.writeHead(503).end('unavailable');
          return;
        }
        messages.push({ to: mail.to, subject: mail.subject, text: mail.text, at: Date.now() });
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: String(messages.length) }));
      } catch {
        res.writeHead(400).end();
      }
    });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/emails') {
    const to = url.searchParams.get('to');
    const found = to ? messages.filter((m) => Array.isArray(m.to) && m.to.includes(to)) : messages;
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(found));
    return;
  }
  const range = req.method === 'GET' && /^\/range\/([0-9A-F]{5})$/.exec(url.pathname);
  if (range) {
    // one padding line (count 0), as the real API adds when asked
    const lines = [`${'0'.repeat(35)}:0`];
    if (BREACHED_SHA1.startsWith(range[1])) lines.push(`${BREACHED_SHA1.slice(5)}:3`);
    res.writeHead(200, { 'content-type': 'text/plain' }).end(lines.join('\r\n'));
    return;
  }
  if (req.method === 'GET' && url.pathname === '/healthz') { res.writeHead(200).end('ok'); return; }
  res.writeHead(404).end();
});

server.listen(8025, '0.0.0.0');
