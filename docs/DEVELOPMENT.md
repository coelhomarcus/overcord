# Local development

Run the frontend and backend on your machine. PostgreSQL is required, and LiveKit and the mail sink are useful when testing calls or email.

## Prerequisites

- Bun 1.4.5 for the server, both frontends and browser tests
- Docker for running local dependencies in containers. The browser tests also need the Compose plugin.

## Set up the repository

The root package, both frontends and browser tests each have a Bun lockfile.

```bash
bun install --frozen-lockfile
bun install --frozen-lockfile --cwd web
bun install --frozen-lockfile --cwd admin
cp .env.example .env
```

The [example](../.env.example) already points to the local database and web app. Set `REGISTRATION_CODE` in `.env` to the code you will use to sign up. To test calls, follow [Voice and video locally](#voice-and-video-locally). For other settings, copy the entries you need from [`.env.optional.example`](../.env.optional.example) into `.env` and uncomment them.

The server reads the optional root `.env` with literal values. Shell environment variables take precedence. Unit tests load `.env.test` explicitly.

## Start the services

Start PostgreSQL once. The data is stored in the `overcord-dev_postgres_data` volume. If you already use PostgreSQL locally, point `DATABASE_URL` at your own Overcord database instead.

```bash
docker run -d --name overcord-dev-postgres --restart unless-stopped \
  -e POSTGRES_USER=overcord -e POSTGRES_PASSWORD=overcord -e POSTGRES_DB=overcord \
  -p 127.0.0.1:5432:5432 -v overcord-dev_postgres_data:/var/lib/postgresql/data \
  postgres:17-alpine
docker exec overcord-dev-postgres pg_isready -h 127.0.0.1 -U overcord -d overcord
```

Repeat the readiness check until it accepts connections. If you previously used the bundled development stack, stop its database container before starting this one. The default development volume is reused with its existing credentials.

## Apply migrations and run the app

```bash
bun run db:migrate
bun run dev
```

Vite serves the web app at [http://localhost:5173](http://localhost:5173) and Fastify the API at [http://localhost:3000](http://localhost:3000).

Stop any local dependency with `docker stop <container-name>` and resume it with `docker start <container-name>`. PostgreSQL data stays in its named volume.

## Voice and video locally

Set these values in `.env`.

```dotenv
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```

Start the LiveKit development server.

```bash
docker run -d --name overcord-dev-livekit --restart unless-stopped \
  -p 127.0.0.1:7880:7880 -p 127.0.0.1:7881:7881 -p 127.0.0.1:7882:7882/udp \
  livekit/livekit-server:v1.13.11 --dev --bind 0.0.0.0 --node-ip 127.0.0.1
```

Browsers on this machine connect to `ws://localhost:7880` and receive media on ports 7881 and 7882. A call needs two accounts in separate browser sessions (a normal and a private window, or [Sample data](#sample-data)). You can also point the `LIVEKIT_*` values at a service you already have.

## Emailed codes locally

Start the development mail sink from the repository root.

```bash
docker run -d --name overcord-dev-mailsink --restart unless-stopped \
  -p 127.0.0.1:8025:8025 -v "$PWD/docker/mailsink.mjs:/mailsink.mjs:ro" \
  oven/bun:1.4.5-alpine bun --no-env-file /mailsink.mjs
```

Use these settings in `.env` for account recovery, email changes and two-step login.

```dotenv
RESEND_API_URL=http://localhost:8025
RESEND_API_KEY=mail-sink
RESEND_FROM_EMAIL=Overcord <noreply@localhost>
```

Restart `bun run dev` and read the codes with `docker logs -f overcord-dev-mailsink`. With these set, signing in from a browser the account has not used lately also asks for an emailed code. Add `EMAIL_CONFIRMATION_REQUIRED=1` to make sign-ups wait for their email ([how it behaves](DEPLOY.md#email-confirmation-at-sign-up)); the sink's log has the code and the `/register/confirm#…` link, which works with `APP_URL` pointing at the web app.

## Sample data

Run `bun run db:seed` against local PostgreSQL for test accounts and a sample server. Restart the API to reload cached memberships.

## Files from another instance

When `DATABASE_URL` points at a database a deployed instance also uses, attachment rows exist locally but their files live on that instance's disk. Set `UPLOADS_REMOTE_URL` to that instance's base URL and the local server fetches a missing file from it on first request, forwarding only your session cookie, and caches it in `UPLOAD_DIR`.

It is a development setting. The server refuses to start when it is set with `NODE_ENV=production` (the Docker image sets it), and it must be HTTPS except on loopback. Never set it on the instance it points at.

## Create an administrator

Set `TOTP_ENCRYPTION_KEY` in `.env` (`openssl rand -base64 32`) and set up an authenticator app in the account's **Settings → Security** before provisioning: the panel only signs in with one. See [administrator provisioning](DEPLOY.md#administration-site).

```bash
bun run admin:grant <your-username>
```

To develop the separate panel, start the backend with `ADMIN_URL=http://127.0.0.1:5174` and run `bun run dev:admin` in a second terminal. Open `http://127.0.0.1:5174` and sign in with the administrator's password and emailed code. The public Vite app stays at `http://localhost:5173`. Without `ADMIN_URL`, the backend starts with the administration API disabled.

`web/` and `admin/` each own their components, styles and dependencies. Install, build or test either frontend from its own directory. Both use the same backend, and the production image includes both builds.

## Run the checks

```bash
bun run check
```

Runs the server test typecheck, lint for both frontends, the dependency audit, the server and frontend tests and the production builds. None of these tests needs PostgreSQL (`.env.test` supplies a placeholder `DATABASE_URL`). See [End-to-end tests](#end-to-end-tests) for browser verification.

- **CI** (`.github/workflows/ci.yml`) runs the server, both frontends, and audit and dead code checks in parallel on pushes to `main` and `develop` and on pull requests that change more than documentation. A separate job runs `bun run test:integration` against a disposable PostgreSQL 17 service on the runner.
- **End-to-end** (`.github/workflows/e2e.yml`) runs the `features`, `restart` and `upgrade` projects in parallel on pull requests into `main`, and on demand from the Actions tab. A failed job uploads the Playwright report and traces.
- **Audit:** `bun audit --prod --audit-level=high` for the root, `web/` and `admin/`. Keep build-only packages such as Tailwind and Vite plugins in `devDependencies`. The image ships only the frontends' build output.
- **Pinned dependencies:** `web/` pins the `@twinkleplop/*` highlighter packages to exact versions because chat code blocks and text previews insert their output as HTML. Bump them deliberately and run `web/tests/shared/lib/highlightCode.test.ts`, which checks escaping in every grammar and alias.

## Scripts

Every script runs from the repository root.

| Script | What it does |
| --- | --- |
| `bun run dev` | API (`:3000`) and web (`:5173`) in watch mode. |
| `bun run dev:admin` | The [admin site](#create-an-administrator) on `:5174` in watch mode. |
| `bun run build` / `bun run start` | Builds the server and both frontends, or starts the built server. |
| `bun run check` | Everything that should pass before pushing ([Run the checks](#run-the-checks)). |
| `bun run test` | `test:server`, `test:web` and `test:admin`. |
| `bun run test:server` / `test:web` / `test:admin` | Unit tests of one side (`bun test` or Vitest). |
| `bun run test:server:coverage` | Server unit tests with Bun's coverage report. |
| `bun run typecheck:server:tests` | Typechecks `server/tests/`. |
| `bun run test:integration` | `server/tests/integration/*.itest.ts` against a throwaway database it creates and drops on your local Postgres. `bun run test:integration <name>` runs only the files whose name contains it. |
| `bun run test:e2e` (and `:features`, `:restart`, `:upgrade`) | The browser suite ([End-to-end tests](#end-to-end-tests)). Needs Docker and Chrome. |
| `bun run check:audit` | The dependency audit, part of `bun run check`. |
| `bun run check:dead-code` | `knip`: unused files, exports and dependencies across `server/`, `web/`, `admin/` and `e2e/` (all dependencies installed). Runs in CI, not in `bun run check`. `knip.json` skips unused exports in the admin's copy of the chat parser, which has to stay identical to the web app's. |
| `bun run db:migrate` | Applies pending migrations (the server also does it at boot unless `MIGRATE_ON_BOOT=0`). |
| `bun run db:generate` | Generates a migration from `server/src/db/schema.ts`. Rename the file to describe the change. |
| `bun run db:seed` | [Sample data](#sample-data). |
| `bun run db:studio` | Drizzle Studio over `DATABASE_URL`. |
| `bun run db:preflight` | Read-only inventory of legacy data that would block a migration (exit 1 means blocked; `--json` for machine output). |
| `bun run db:repair` | Repairs the legacy relationship rows `db:preflight` reports. |
| `bun run db:rehearse` | Rehearses the migrations on throwaway local databases. |
| `bun run backup` / `restore` | Backup and restore, see [DEPLOY.md](DEPLOY.md#backups). |
| `bun run backup:rehearse` | Backup, restore and a boot on throwaway local databases ([below](#backup-scripts-locally)). |
| `bun run admin:grant -- <username>` / `admin:revoke` | Gives or takes administrator access. |
| `bun run auth:remove-authenticator -- <username>` | Removes an account's authenticator app and recovery codes, for someone who lost both. Ends its panel sessions and leaves a `cli` audit entry. |
| `bun run emoji:data` | Rebuilds `web/public/emoji-data/pt/emojis.json` from the pinned `emojibase-data`, leaving out what the pinned `@discordapp/twemoji` cannot draw. Run it after bumping either. |
| `bun run icons` | Rebuilds the web app's Fluent icons from `@fluentui/svg-icons`. Add new icons to `FLUENT_ICONS` in `web/scripts/buildIcons.ts`. Icons Overcord draws itself, on the same 20 px grid, go in `web/src/shared/ui/icons/custom/customIcons.tsx` through `createCustomIcon`; the script leaves them out. |
| `bun run --cwd admin icons` | Rebuilds the administration site's Fluent icons. Add new icons to `FLUENT_ICONS` in `admin/scripts/buildIcons.ts`. Each frontend tests that its generated file is current. |

`build:server`, `build:web` and `build:admin` are the parts of `build`. The root calls scripts in `web/` and `admin/` (`dev`, `build`, `lint`, `preview`, `test`, `test:coverage`) and `e2e/` (`test`, `test:features`, `test:restart`, `test:upgrade`, `report`, `typecheck`). Run frontend and E2E scripts with `bun run --cwd <package> <script>`.

The scripts behind `db:*`, `admin:*`, `backup*`, `restore` and `test:integration` live in `server/src/scripts/`, each with a header comment on how to call it.

## End-to-end tests

`e2e/` drives the real app in Chrome with several accounts at once. The Docker stack runs the app behind Traefik alongside a LiveKit dev server, a disposable in-memory Postgres and a mail sink, which also stands in for Have I Been Pwned with one breached password, `senha-vazada-e2e`, and refuses the first email to any address starting with `falha-uma-vez-`. Sign-ups wait for their email (`EMAIL_CONFIRMATION_REQUIRED=1`). Chrome connects to LiveKit through a published port, while the backend reaches the room management API on the Compose network. Stop `overcord-dev-livekit` and `overcord-dev-mailsink` before the tests if they are running, since those ports overlap. The app answers `http://localhost:8080` and, as the admin site, `http://127.0.0.1:8080`.

```bash
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 bun install --frozen-lockfile --cwd e2e   # once; uses the installed Chrome
bun run test:e2e
```

- `test:e2e:features`: every feature on the working tree's build.
- `test:e2e:restart`: what a redeploy of the same build must survive.
- `test:e2e:upgrade`: tabs opened on the production version (`origin/main`, or `E2E_BASE_REF`) while the server is upgraded to the working tree. It adapts to what the base version supports and says so in the report's annotations.

Each run builds `overcord-e2e:head` from the working tree (uncommitted changes included), starts the stack, runs and removes it. `E2E_KEEP_STACK=1` leaves it up at `http://localhost:8080`, `E2E_HEADED=1` shows the browsers, `E2E_RETRIES=0` turns retries off, and `E2E_HEAD_IMAGE=<tag>` tests an image you built yourself. A failure keeps a trace, video and screenshot: `bun run --cwd e2e report` opens the report, `bun --bun playwright show-trace <trace.zip>` (from `e2e/`) replays it.

Playwright runs on Bun and uses the installed Google Chrome. Its CLI scripts use `bun --bun` to select the runtime.

### How a spec runs

1. Global setup builds the image and starts the stack (`e2e/stack/`). Tests share it and run one at a time.
2. The `users` fixture (`e2e/fixtures/test.ts`) signs up real accounts, each in its own browser context, and confirms each one with the code from the sink. `users.create(prefix, { device: 'phone' })` makes it a touch phone. Chrome gets a fake camera and microphone, so calls carry real media through LiveKit.
3. Data is set up through the app's HTTP routes (`e2e/fixtures/api.ts`), never by writing to the database, which the app caches in memory.
4. The spec drives the UI by role and pt-BR label (`e2e/fixtures/app.ts`) and checks what a person would see. `waitForSocketEvent` waits for a server event in a tab, and emailed codes come from the sink (`waitForEmailCode` in `e2e/stack/stack.ts`). A Content-Security-Policy violation in any console fails the test.
5. Restart and upgrade specs change the server under the open tabs: `deploy()` recreates the app container like a redeploy (and fixes the uploads owner as [DEPLOY.md](DEPLOY.md#folders-and-permissions) asks), `stopApp()`/`startApp()` keep it down for a while.

### What is covered

The browser suites cover authentication, messaging, calls, uploads, and settings. Restart and upgrade projects verify recovery and compatibility. See [specs](../e2e/specs).

## Backup scripts locally

`bun run backup` and `bun run restore` (documented in [DEPLOY.md](DEPLOY.md#backups)) need `pg_dump` and `pg_restore` (at least as new as the server), and `tar` to restore a folder backup from an older version. On a Mac without the PostgreSQL client tools, point `PG_DUMP_BIN` and `PG_RESTORE_BIN` at wrappers that run them in the dev database container:

```sh
#!/bin/sh
# pg_dump-in-docker; the pg_restore twin is the same with pg_restore
exec docker exec -i -e PGPASSWORD -e PGUSER -e PGDATABASE -e PGHOST -e PGPORT overcord-dev-postgres-1 pg_dump "$@"
```

`bun run backup:rehearse` runs the whole path on throwaway `overcord_rehearsal_*` databases of your local Postgres: seeds data and files, writes a backup ZIP (and cancels another halfway), restores it, boots the real server on it and checks a sign-in and byte-for-byte downloads, plus the restore's refusals. Run it after changing the schema or `server/src/modules/backups/`; `--keep` leaves the databases for inspection.

## Server limits and background jobs

The defaults below come from `server/src/config/env.ts`. The settings you can override are in [`.env.optional.example`](../.env.optional.example).

### Data retention

A daily sweep (`modules/retention/`, two minutes after boot, then every 24 hours) trims tables that grow with use, at most 1000 rows per statement. Each setting is in days; `0` keeps rows forever, and a value that is not a whole number stops the server at boot.

| Setting | Default | What it trims |
| --- | --- | --- |
| `AUDIT_RETENTION_DAYS` | `0` | `admin_audit_logs` |
| `DATA_REPAIRS_RETENTION_DAYS` | `0` | `data_repairs`, the only record of what a legacy repair changed |
| `NOTIFICATION_READ_RETENTION_DAYS` | `30` | notifications, by the time they were read |
| `NOTIFICATION_UNREAD_RETENTION_DAYS` | `90` | notifications never read |
| `OUTBOX_RETENTION_DAYS` | `7` | delivered `outbox_events` (failed ones stay for an administrator to see) |
| `EXTERNAL_USAGE_RETENTION_DAYS` | `90` | `external_api_usage`, the hourly counts of calls to third-party services |
| `SERVER_AUDIT_RETENTION_DAYS` | `90` | `server_audit_logs`, each server's own log |

App login sessions expire after `SESSION_TTL_DAYS` (30 by default). [Administration site sessions](DEPLOY.md#administration-site) expire after 24 hours. Both also end after `SESSION_IDLE_DAYS` of inactivity (14 by default, with `0` to turn off idle expiry). Login sessions store the address and browser. Activity sessions are pruned 400 days after they were last seen. `/admin/system` shows each limit and what the last sweep deleted.

A new table with retention gets an entry in `modules/retention/retentionTargets.ts` (or calls `registerRetentionTarget`) with its own variable read through `parseRetentionDays`, a row above, a line in `.env.optional.example` and a label in `RETENTION_TABLE_LABEL` on the admin system page (`admin/src/features/admin/SystemPage.tsx`).

### Upload limits

Each attachment is capped by the account's plan: `FREE_MAX_ATTACHMENT_BYTES` (8 MiB by default) without [Turbo](#turbo) and `TURBO_MAX_ATTACHMENT_BYTES` (256 MiB) with it. `init` reads the plan when the upload starts and answers `413 file_too_large` past it, with `maxBytes` and both `limits`; the manifest then holds every chunk to the declared size, so a modified client cannot send more. The composer gets both limits in `welcome.attachmentLimits` and follows the plan with `useAttachmentLimit()`, so it drops to the free limit the moment Turbo ends. It offers Turbo when a file would fit it, and judges a photo it will compress only after compression (at upload). Changing a limit only requires a server restart.

Without Turbo, photos are always compressed. The composer keeps "Compactar imagens" on and locked (and so does its setting), and the server re-encodes what it stores anyway, since a modified page could skip that: on `complete`, a still JPEG, PNG or WebP from an account without Turbo becomes a WebP at 80% quality with its EXIF orientation applied and the rest of its metadata dropped (`attachmentCompression.ts`), named `.webp`, when that makes it smaller. Animations, other files and pictures past the decode limits in `server/src/lib/imageLimits.ts` are stored as sent.

A chunked upload reserves its declared size against `MAX_STORAGE_BYTES` (30 GB) at `init`, so two uploads cannot both take the last free space. Because reserving is free, it is bounded:

- **Per account:** at most 8 open uploads (`MAX_OPEN_UPLOADS_PER_USER`), and at most `MAX_PENDING_UPLOAD_BYTES_PER_USER` (one full message of Turbo's largest files, 1 GiB) not yet sent. Past either, `init` answers `409 quota_exceeded`.
- **Idle uploads** lose their reservation after 15 minutes without a chunk (`UPLOAD_IDLE_TTL_MS`); any upload goes after 24 hours (`UPLOAD_SESSION_TTL_MS`).
- **Every write** (attachments, profile images, emojis, stickers, sounds) checks the ceiling with `hasRoomFor`, which counts open reservations.

### Socket connection caps

`join` refuses a new live connection past `MAX_PARTICIPANTS` (500, the whole instance, answered with `full`), `MAX_CONNECTIONS_PER_USER` (4) or `MAX_CONNECTIONS_PER_IP` (20), both answered with `too_many_connections`. A resume (`join {id, token}`) is never refused, and a connection waiting out its reconnect grace holds no slot. The per-address cap needs `TRUST_PROXY=1` behind a proxy, or every client shares the proxy's address. It counts addresses as the [brute-force limits](#brute-force-limits) do.

### Brute-force limits

Failed logins, wrong reset codes, code requests, username checks, wrong invite codes and sign-ups are counted in the `rate_limit_windows` table (`modules/auth/ratelimit.ts`), keyed by a SHA-256, so a restart gives nobody fresh attempts.

Each email code also has its own attempt limit. Verification counts the attempt and consumes the code in one database update when the code matches or the last attempt is spent. If the same correct code arrives concurrently, exactly one request succeeds.

- **Limits:** 10 failures per account and per address in 15 minutes for logins, invite codes and reset codes; 10 code requests per address (recovery) or account (email change) in 15 minutes, and at most 5 code emails per account in 15 minutes; `REGISTRATIONS_PER_IP_PER_HOUR` sign-ups per address (trying again with an address that already waits for its email does not count); a waiting sign-up's code allows 5 tries per email, and its resends wait 30 seconds after each email; 30 username checks per account per minute and 300 per day.
- **Password recovery:** 10 wrong codes in 15 minutes block verification for the account for 15 minutes. If another window reaches the limit within 24 hours of the previous block ending, the duration doubles, up to 24 hours. A successful reset outside a block clears the history. Username and email share the account counter, and unknown identifiers follow the same escalation. The per-address limit uses a fixed window.
- **Remembered browsers** can pass a blocked account counter with the right password or code and have their own budget for recovery emails. The address limits still apply. Completing a login, a sign-up or a password reset issues or renews a 30-day, HttpOnly device cookie that survives logout. Without one, an account without two-step login signs in only through a code to its email (`twoFactor.reason: 'new_browser'`). `known_logins` stores its hash per account and site (app or admin). Existing browsers get the cookie the next time they complete a login. Signing in to a different account replaces that site's cookie. The IP and user-agent fingerprint is used only for [sign-in alerts](INTEGRATIONS.md#resend).
- **Fail closed:** if the database cannot answer, the attempt is refused with `503 rate_limit_unavailable`.
- **In memory on purpose:** socket flood control, link previews and game searches only cap short bursts, so losing their counts on a restart costs nothing.
- **Per address** means IPv4 as is and IPv6 by its /64 prefix, since one IPv6 client holds the whole /64 and could take a fresh address for each request. An IPv4-mapped address (`::ffff:a.b.c.d`) counts as its IPv4. Every per-address key, here and in flood control, goes through `rateLimitSubject` (`http/clientInfo.ts`); logs and the session list keep the full address.
- **A new limit** uses `checkBlocked` / `recordFailure` / `reset` for mistakes, or `consume` for requests counted either way, with a key namespace of its own (tests in `server/tests/integration/rateLimits.itest.ts`).

## Restarting the server during a call

To verify recovery, join a voice channel with two accounts, restart `bun run dev`, and check that both stay connected without reloading either tab. Reloading a tab ends that tab's LiveKit connection. The [`restart` end-to-end specs](#end-to-end-tests) cover calls, chat and uploads through a backend restart. The [`upgrade` specs](#end-to-end-tests) keep an older tab open through the deploy.

### How clients resume

LiveKit carries the media independently of the Bun API. The API records participant call membership in PostgreSQL (`call_presence`) and ringing or active DM calls in `dm_calls_active`. On boot it restores participants without sockets, retaining the saved participant ID and resume token so the browser can reclaim the same LiveKit identity. Restored participants wait up to `CALL_RESTORE_GRACE_MS` for their original tab, even if another tab for the same account joins first. Persistence is injected into the call modules, and ordered writes log failures without interrupting a live call. [Server startup](../server/src/app/bootstrap.ts) · [Participant state](../server/src/modules/presence/participants.ts) · [DM call state](../server/src/modules/calls/dmCalls.ts)

Restored connections count toward the one-call-per-account limit. A join from another tab or device receives `call-elsewhere` if the account already holds a call. If the user confirms the move, the new connection sends `replace: true` and the previous one receives `call-replaced`. [Call replacement](../server/src/modules/presence/participants.ts)

On shutdown the API sends `server-restart` and closes the transports. Removing participants would also delete the rows the next process needs. Closing individual sockets can deliver an explicit server disconnect through the proxy that older clients cannot retry automatically. Current clients retry an explicit server disconnect after the restart notice. That condition prevents two tabs with the same identity from repeatedly disconnecting each other. [Socket reconnection](../web/src/state/hooks/useSocketConnection.ts)

After `welcome`, the client reports media state such as microphone, camera and sharing again. If LiveKit is still connected but the API has lost the call, the client tries to rejoin a voice channel or leaves the stale DM call. A DM answer clicked while offline is sent after `welcome` if the same call is still ringing. Other one-shot socket actions need their own retry when they must survive disconnects. [Call lifecycle](../web/src/features/calls/useCallLifecycle.ts) · [DM call answers](../web/src/features/calls/useDmCall.ts)

### How chat and uploads resume

The chat outbox resends pending messages after `welcome` with the original `clientMessageId`. On a duplicate, the server returns the original message. Upload sessions survive on disk. During an upload retry, a proxy response such as a 404 or 502 without the app's error envelope counts as an outage. See the [deploy guide](DEPLOY.md#updating) for the retry window. [Chat outbox](../web/src/features/chat/useMessageOutbox.ts) · [Chunked uploads](../web/src/shared/lib/chunkedUpload.ts)

See [AGENTS.md](../AGENTS.md#realtime-compatibility-and-deploys) for the rules to follow when changing these paths.

## Content-Security-Policy

The page policy lives in `server/src/http/pageSecurityPolicy.ts`. Fastify builds it at startup from the web build, and a second one from the admin build for `ADMIN_URL`'s host. To see the policy, run the production build (`bun run build`, then `bun run start` on port 3000) or the end-to-end suite. The Vite dev server serves without this policy.

- **Scripts** only from our origin. The SHA-256 hashes are computed from the built versions of `web/index.html` and `web/public/offline.html`. Inline event handlers cannot be hashed (use `addEventListener`), and `eval`, `new Function` and WebAssembly stay blocked. Embed a provider's player as an iframe to avoid loading its third-party script.
- **Styles:** stylesheets from our origin, and `<style>` elements only when their text matches a hash from the build (the offline page, the theme bootstrap, and the crop dialog's sheet in `csp-style-sources.json`). Style attributes stay allowed, since React, Motion and Base UI set them while rendering.
- **Images** from our origin and `https://*.klipy.com`; every other third-party picture goes through the [media proxy](INTEGRATIONS.md#media-proxy), unless `MEDIA_PROXY=0`. **Media** from any `https:` host. **Connections** to our origin, `LIVEKIT_URL` (any `*.livekit.cloud` host for LiveKit Cloud), and KLIPY's API when it is configured.
- **Frames** only from the link-preview player hosts (`PLAYER_HOSTS` in `server/src/modules/link-preview/playerHosts.ts`), which the client mirrors in `web/src/features/media/linkPlayer.ts`: a new player host goes into both.

**Adding a domain:** add it to the matching directive in `buildContentSecurityPolicy` (conditional on its env variable if it has one), add a case to `server/tests/http/securityHeaders.test.ts`, and run the feature's end-to-end spec. A blocked request shows in the browser console as `… violates the following Content Security Policy directive` and in the server log as `content security policy violation`. `CSP_REPORT_ONLY=1` reports without blocking, for rolling out a riskier change.

## Single-instance assumption

The server is written for one process, and production runs one ([DEPLOY.md](DEPLOY.md#one-instance-only)). This is the inventory for whoever decides to change that; nothing here is planned.

| State | Where | What a second instance gets wrong |
| --- | --- | --- |
| Socket.IO rooms and broadcasts | `realtime/socket.ts` (no adapter) | Events never reach sockets on the other instance |
| Presence, call participants, resume tokens | `modules/presence/participants.ts` | Lists, call tiles and resumes only know their own instance; `call_presence` is read back only at boot |
| DM call state and ring timers | `modules/calls/dmCalls.ts` | Per process; `dm_calls_active` is read only at boot |
| Presence status, idle and status expiry | `modules/presence/userStatus.ts`, `presenceStatus.ts` | Changes are announced only to that instance's sockets |
| Open activity sessions | `modules/activity/activitySessions.ts` | Each process tracks what it sees and closes interrupted rows at boot |
| Login session cache (60 s) | `modules/auth/session.ts` | A logout or ban reaches one instance's cache only |
| Server snapshot cache (roles, members, channels) | `modules/servers/serverAccess.ts` | `invalidateServer` clears one instance; the other serves stale permissions |
| Upload reservations and locks | `modules/attachments/uploadSession.ts` | Storage and per-account caps only see their own instance |
| Uploaded files and data exports | `./uploads`, `EXPORT_DIR` | On the local disk; at boot every instance requeues exports being built |
| Profile edit queue | `modules/presence/profileQueue.ts` | Two tabs on different instances can save out of order |
| Flood control, link preview quota and cache, game search cache | `realtime/floodControl.ts`, `modules/link-preview/`, `modules/games/gameSearch.ts` | Per-instance counts and caches |
| Embed backfill, retention and orphan sweep reports | `modules/messages/messageEmbeds.ts`, `modules/retention/`, `modules/attachments/orphanSweeper.ts` | Repeated work; the admin page shows whichever instance answered |

Already coordinated through Postgres: the brute-force counters, the outbox drain, the profile connection sync, IGDB request pacing, user-pair locks and the report-resolution lock.

When you add state that lives in the process, add a row.

## Profile connections and Wall

Connections (Settings → Connections) are a URL or an account on MyAnimeList, GitHub, Steam or Twitch. They are self-declared, not verified. The profile shows the account handle when available, or Steam's public display name for a SteamID without a handle. A connection with "Show on profile" off stays in its owner's settings but leaves the profile and the Wall; its widgets come back when it is shown again.

On the owner's Wall, hovering over a widget reveals its reorder and remove controls. Each game cover responds to hover independently.

To develop the widgets locally:

- GitHub needs no setup.
- MyAnimeList needs `MAL_CLIENT_ID`; Steam needs `STEAM_WEB_API_KEY`; Twitch and game search need `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`. How to get each is in [INTEGRATIONS.md](INTEGRATIONS.md).
- Steam and Twitch profiles are checked when connected. The [backend refreshes snapshots](INTEGRATIONS.md#how-connection-syncing-works) for all four providers. When a widget stays empty, look for `connection-sync` in the backend logs.

API: connections at `/api/me/connections` (`PATCH /api/me/connections/:id` with `{ "showOnProfile": boolean }`), the Wall layout at `PUT /api/me/wall`, another person's Wall at `/api/users/:userId/wall`. Add `?catalog=2` to the connections and Wall routes for the activity, Steam and Twitch widgets; without it a client sees and edits only the original catalog, and saving does not drop the newer widgets.

### Games widgets

Favorite game, games I like, games in rotation and want to play are not tied to a connection (`connection_id` is null, so `profile_wall_widgets` also has `user_id`). Their data is what the owner picked, in `profile_games`, saved together with the Wall:

```json
{ "widgets": [{ "connectionId": null, "type": "igdb-liked-games" }], "games": { "liked": [{ "igdbId": 1, "name": "…", "slug": "…", "coverImageId": "…", "releaseYear": 2020 }] } }
```

A list left out of `games` is untouched; a list present replaces the stored one. Lists stay saved when their widget leaves the Wall. Without IGDB credentials the widgets still appear and the picker says search is unavailable (what the end-to-end suite sees). Search is `GET /api/games/search?q=`.

### Activity widgets

Most played and the summary (7 or 30 days, `period: 7` or `30`) and recently played come from stored activity reports. Presence records one open session per account on the server's clock and checkpoints it every 30 seconds. After a crash, startup closes open rows at their last checkpoint. Games hidden in Settings → Activity are left out of every total, and turning sharing off removes these widgets from the published Wall while keeping them in the editor. Sessions are kept 400 days after they were last seen, included in the data export, and deleted with the account.

Providers' limits and failures are in [INTEGRATIONS.md](INTEGRATIONS.md#myanimelist).

### Profile badges

Administrators manage manual badges from the account panel. The Turbo badge follows active grants and disappears at expiry or revocation.

### Turbo

Administrators grant Turbo under **Users → Turbo** for 1 day, 1 week, 1 month, 1 year (365 days), or until a chosen date. Fixed durations stack after the current grant. Revoking ends active and scheduled periods. Existing expiry dates survive the migration.

The admin endpoint accepts `1d`, `7d`, `30d`, `365d`, or `until`, with an audit reason. `turboChanged` refreshes permissions and broadcasts `my-turbo`. The server checks all limits. The Turbo page and locked controls point users to their instance admin.

### Feedback

People send feedback from the page at `/feedback` (`web/src/features/feedback/`), under Turbo in the DM list: a category (`idea`, `problem`, `other`), a title and a description, checked by `parseFeedbackInput` (`server/src/modules/feedback/feedbackPolicy.ts`) and limited to 10 an hour per account. `GET /api/feedback` lists the account's own feedback, never who on the team answered. An admin moves one between `open`, `reviewing`, `approved` and `declined` and writes the answer in the administration site (Feedback), through `POST /api/admin/feedback/:id/review`, recorded as `feedback.review`.

Each change by the team sets `team_updated_at`; opening the page posts `/api/feedback/seen`, which sets `seen_at`. An item is news (`unseen`) while the first is newer, and the DM list's Feedback button shows a dot. The server sends `feedback-updated` (protocol 41) to the author's tabs on every change, and they read the list again (`reloadMyFeedback`).

### Support

People open tickets in Settings > Suporte (`/settings/support`, `web/src/features/support/`), the last category, also reached from the support icon beside the inbox in the top bar (`SupportButton`). A ticket has a category (`question`, `problem`, `account`, `other`), a subject and a conversation in `support_messages`, checked by `parseSupportTicketInput` and `parseSupportMessage` (`server/src/modules/support/supportPolicy.ts`). Opening one is limited to 5 an hour per account and messages to 60 an hour. `/api/support/tickets` lists, opens and reads the account's own tickets, and `/api/support/tickets/:id/messages` answers; the author never learns which admin wrote.

A ticket is `open` (waiting for the team), `in_progress`, `waiting_user` or `resolved`. The author writing again sets it back to `open`, which reopens a resolved one. In the administration site (Suporte), an admin answers through `POST /api/admin/support/:id/reply` with the status the answer leaves (`waiting_user` unless chosen otherwise), recorded as `support.reply`, or changes only the status through `POST /api/admin/support/:id/status`, recorded as `support.status`. The queue is ordered by `last_message_at`.

Each change by the team sets `team_updated_at`; opening the ticket posts `/api/support/tickets/:id/seen`, which sets `seen_at`, and the top bar's icon shows a dot while a ticket is `unseen`. The server sends `support-updated` with the `ticketId` (protocol 42) to the author's tabs on every change, and they read the list and that ticket again (`reloadSupportTicket`). The message the author sends shows at once and is taken back if the server refuses it.

### Official account

Overcord's own account is a `users` row with `official = true` (at most one, `users_official_key`), created and edited in the administration site (Conta oficial) through `/api/admin/official`, with its photo uploaded to `/api/admin/official/avatar` and its 16:9 banner to `/api/admin/official/banner`, which takes the frame chosen in the panel as `?crop=left,top,width,height` (`server/src/modules/official/officialAccount.ts`). Nobody signs in to it: its password hash matches no password and login refuses it anyway. Friend requests to it are answered `user_unavailable`, so nobody can write to its DMs, and the web app replaces the composer there with a notice and hides the call button. `PublicUser.official` (protocol 41) makes clients draw the OFICIAL tag beside its name (`web/src/features/official/OfficialTag.tsx`).

An announcement (`POST /api/admin/official/announcements`, audited as `official.announce`) is a message from it in its DM with every active account that existed when it was sent (`server/src/modules/official/announcements.ts`). Delivery runs in the background in batches of 50: each copy is claimed in `announcement_deliveries` in the same transaction that writes the message and queues its push, so it never goes out twice, and startup resumes any announcement without `finished_at`. An online tab that has never seen the account gets a `presence-sync` with its profile before the DM arrives, and a profile change re-sends it to everyone online who knows the account. To try it, create the account in the panel, send an announcement and watch it arrive in another account's DM list.

## Sharing into the app (Web Share Target)

`web/public/manifest.webmanifest` declares a `share_target`, so the installed app appears in Android Chrome's share sheet (not on iOS, and not for a plain browser tab).

- The share is a `multipart/form-data` POST to `/share-target` that the service worker (`web/public/sw.js`) answers, so it needs a production build with the worker registered. The worker stores the files in Cache Storage (`overcord-share-v1`) and redirects to `/share?id=<id>`; nothing reaches the server yet.
- `features/share/SharePage.tsx` lets the person pick a DM or channel and hands the files and text to its composer, so the usual size and count limits apply. Unfinished shares expire after an hour. The cache name, path and expiry exist in both `sw.js` and `features/share/sharedPayload.ts`; change them together.
- To try it: serve the build over HTTPS (or `localhost`), install the app on an Android phone and share a picture. `chrome://inspect` shows the worker and its Cache Storage.

## Troubleshooting

- Use `docker ps -a` to see which containers are running and `docker logs <container-name>` to investigate startup failures.
- If port 5432, 7880–7882 or 8025 is already in use, check for another local service or a running end-to-end stack.
