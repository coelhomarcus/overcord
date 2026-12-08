# Local development

Run the API and both frontends on your machine. You need PostgreSQL. LiveKit and the mail sink are optional, for testing calls and email. To run Overcord in production, see [DEPLOY.md](DEPLOY.md).

## Prerequisites

- Bun 1.4.5
- Docker (with the Compose plugin for the browser tests)

## Set up the repository

```bash
bun install --frozen-lockfile
bun install --frozen-lockfile --cwd web
bun install --frozen-lockfile --cwd admin
cp .env.example .env
```

[`.env.example`](../.env.example) already points at the local database and web app. Set `REGISTRATION_CODE` to the code you will sign up with. For anything else, copy entries from [`.env.optional.example`](../.env.optional.example).

The server reads `.env` as literal values, and shell variables take precedence. Unit tests load `.env.test` instead.

## Start the services

Start PostgreSQL once. Its data stays in the `overcord-dev_postgres_data` volume. To use a PostgreSQL you already run, point `DATABASE_URL` at it instead.

```bash
docker run -d --name overcord-dev-postgres --restart unless-stopped \
  -e POSTGRES_USER=overcord -e POSTGRES_PASSWORD=overcord -e POSTGRES_DB=overcord \
  -p 127.0.0.1:5432:5432 -v overcord-dev_postgres_data:/var/lib/postgresql/data \
  postgres:17-alpine
docker exec overcord-dev-postgres pg_isready -h 127.0.0.1 -U overcord -d overcord
```

Repeat the readiness check until it accepts connections. Use `docker stop` and `docker start` with the container name to pause and resume any local dependency.

## Apply migrations and run the app

```bash
bun run db:migrate
bun run dev
```

The web app runs at <http://localhost:5173> and the API at <http://localhost:3000>.

## Voice and video locally

Add to `.env`:

```dotenv
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```

Start the LiveKit development server:

```bash
docker run -d --name overcord-dev-livekit --restart unless-stopped \
  -p 127.0.0.1:7880:7880 -p 127.0.0.1:7881:7881 -p 127.0.0.1:7882:7882/udp \
  livekit/livekit-server:v1.13.11 --dev --bind 0.0.0.0 --node-ip 127.0.0.1
```

A call needs two accounts in separate browser sessions, such as a normal and a private window, or the [sample data](#sample-data).

## Emailed codes locally

Start the mail sink from the repository root:

```bash
docker run -d --name overcord-dev-mailsink --restart unless-stopped \
  -p 127.0.0.1:8025:8025 -v "$PWD/docker/mailsink.mjs:/mailsink.mjs:ro" \
  oven/bun:1.4.5-alpine bun --no-env-file /mailsink.mjs
```

Add to `.env`, then restart `bun run dev`:

```dotenv
RESEND_API_URL=http://localhost:8025
RESEND_API_KEY=mail-sink
RESEND_FROM_EMAIL=Overcord <noreply@localhost>
```

Read the codes with `docker logs -f overcord-dev-mailsink`. With email configured, signing in from a new browser also asks for a code. Add `EMAIL_CONFIRMATION_REQUIRED=1` to [make sign-ups wait for their email](DEPLOY.md#email-confirmation-at-sign-up).

## Sample data

`bun run db:seed` creates test accounts and a sample server. Restart the API afterwards.

## Files from another instance

When `DATABASE_URL` points at a deployed instance's database, set `UPLOADS_REMOTE_URL` to that instance's URL. The local server then downloads missing attachments from it with your session cookie and caches them in `UPLOAD_DIR`.

This is for development only: the server refuses to start with it under `NODE_ENV=production`, it must be HTTPS except on loopback, and it must never point at the instance itself.

## Create an administrator

1. Set `TOTP_ENCRYPTION_KEY` in `.env` (`openssl rand -base64 32`).
2. Sign up, then set up an authenticator app in **Settings → Security**.
3. Run `bun run admin:grant <your-username>`.
4. Start the backend with `ADMIN_URL=http://127.0.0.1:5174` and run `bun run dev:admin` in a second terminal.
5. Open <http://127.0.0.1:5174>.

Without `ADMIN_URL`, the admin API is off. `web/` and `admin/` each have their own dependencies; install, build and test each from its own folder. See also [Administration site](DEPLOY.md#administration-site).

## Run the checks

```bash
bun run check
```

This runs typechecks, lint, the dependency audit, the unit tests of every package and the production builds. It needs no database.

- **CI** runs the same checks plus `check:dead-code` and `test:integration` (against a disposable PostgreSQL) on pushes and pull requests.
- **E2E** runs the `features`, `restart` and `upgrade` projects on pull requests into `main`.
- Keep build-only packages in `devDependencies`: the audit covers production dependencies only.
- The `@twinkleplop/*` highlighter packages are pinned because their output is inserted as HTML. After bumping them, run `web/tests/shared/lib/highlightCode.test.ts`.

## Scripts

Run every script from the repository root.

| Script | What it does |
| --- | --- |
| `bun run dev` | API and web app in watch mode |
| `bun run dev:admin` | Admin site on `:5174` |
| `bun run build` / `bun run start` | Build everything / start the built server |
| `bun run check` | All checks ([above](#run-the-checks)) |
| `bun run test` | Unit tests of server, web and admin (`test:server`, `test:web`, `test:admin`) |
| `bun run test:server:coverage` | Server unit tests with coverage |
| `bun run typecheck:server:tests` | Typecheck `server/tests/` |
| `bun run test:integration [name]` | Integration tests on a throwaway local database |
| `bun run test:e2e` (`:features`, `:restart`, `:upgrade`) | [Browser tests](#end-to-end-tests) |
| `bun run check:audit` | Dependency audit |
| `bun run check:dead-code` | Unused files, exports and dependencies (`knip`) |
| `bun run db:migrate` | Apply migrations (the server also does it at boot) |
| `bun run db:generate` | Generate a migration from `server/src/db/schema.ts`; rename it to describe the change |
| `bun run db:seed` | [Sample data](#sample-data) |
| `bun run db:studio` | Drizzle Studio |
| `bun run db:preflight` | List legacy data that would block a migration (`--json` available) |
| `bun run db:repair` | Repair what `db:preflight` reports |
| `bun run db:rehearse` | Rehearse migrations on throwaway databases |
| `bun run backup` / `restore` | [Backups](DEPLOY.md#backups) |
| `bun run backup:rehearse` | Rehearse backup and restore ([below](#backup-scripts-locally)) |
| `bun run admin:grant <user>` / `admin:revoke` | Give or remove administrator access |
| `bun run auth:remove-authenticator <user>` | Remove a lost authenticator app (audited as `cli`) |
| `bun run emoji:data` | Rebuild the emoji datasets after bumping `emojibase-data` or `@discordapp/twemoji` |
| `bun run icons` | Rebuild the web app's icons; add new ones to `FLUENT_ICONS` in `web/scripts/buildIcons.ts` |
| `bun run --cwd admin icons` | Rebuild the admin site's icons |

Run scripts of `web/`, `admin/` and `e2e/` with `bun run --cwd <package> <script>`. The server scripts live in `server/src/scripts/`, each with a usage comment.

## Localization

Both frontends use i18next with catalogs in `src/shared/i18n/locales/`. English is the default and fallback, and Brazilian Portuguese is the second language.

- Use `useTranslation('namespace')` and keep messages in the namespace of the feature that owns them.
- Use named placeholders (`{{email}}`), `count` for plurals, and the active locale for dates and numbers.
- To add a language, copy the English catalog in each frontend, register it, add it to the language picker and cover it with a browser test.

The frontends send the chosen language in `Accept-Language`, and the API uses it for errors and emails.

## End-to-end tests

`e2e/` drives the real app in Chrome with several accounts. It runs a Docker stack with the app, LiveKit, a throwaway PostgreSQL and a mail sink. Stop `overcord-dev-livekit` and `overcord-dev-mailsink` first, because their ports overlap.

```bash
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 bun install --frozen-lockfile --cwd e2e   # once
bun run test:e2e
```

| Project | What it checks |
| --- | --- |
| `test:e2e:features` | Every feature on the working tree's build |
| `test:e2e:restart` | What a redeploy of the same build must survive |
| `test:e2e:upgrade` | Tabs on the production version (`origin/main` or `E2E_BASE_REF`) while the server upgrades to the working tree |

Each run builds the working tree, uncommitted changes included. Useful variables: `E2E_KEEP_STACK=1` leaves the stack up at <http://localhost:8080>, `E2E_HEADED=1` shows the browsers, `E2E_RETRIES=0` turns off retries, `E2E_HEAD_IMAGE=<tag>` tests your own image. After a failure, `bun run --cwd e2e report` opens the report with traces.

When writing a spec:

- Create accounts with the `users` fixture (`e2e/fixtures/test.ts`) and data through the app's HTTP routes (`e2e/fixtures/api.ts`), never in the database.
- Find controls by role and localized label. Emailed codes come from `waitForEmailCode`.
- In restart and upgrade specs, use `deploy()`, `stopApp()` and `startApp()`, and wait for `welcome` before sending socket actions.
- A Content-Security-Policy violation fails the test.

## Backup scripts locally

`bun run backup` and `bun run restore` need `pg_dump` and `pg_restore` at least as new as the server. Without them, point `PG_DUMP_BIN` and `PG_RESTORE_BIN` at a wrapper that runs them in the database container:

```sh
#!/bin/sh
exec docker exec -i -e PGPASSWORD -e PGUSER -e PGDATABASE -e PGHOST -e PGPORT overcord-dev-postgres pg_dump "$@"
```

`bun run backup:rehearse` backs up, restores and boots the server on throwaway databases, then checks the result. Run it after changing the schema or `server/src/modules/backups/`. `--keep` keeps the databases.

## Restarting the server during a call

To verify it, join a voice channel with two accounts, restart `bun run dev`, and check that both stay in the call without reloading. The [`restart` and `upgrade` E2E projects](#end-to-end-tests) cover this automatically.

What survives a restart:

- **Calls:** LiveKit keeps the media flowing. The API saves call membership in PostgreSQL and, at boot, waits `CALL_RESTORE_GRACE_MS` for each participant's tab to come back with its saved ID and resume token.
- **One call per account:** restored participants count. A second tab gets `call-elsewhere` and can take over the call with `replace: true`.
- **Shutdown:** the API broadcasts `server-restart` and closes the transports without removing participants.
- **After `welcome`:** clients report their media state again, rejoin or leave a call the server lost, resend pending chat messages with their original ID, and resume uploads.

Follow [AGENTS.md](../AGENTS.md#realtime-compatibility-and-deploys) when changing these paths.

## Content-Security-Policy

The policy is built at startup in `server/src/http/pageSecurityPolicy.ts`, one for the web app and one for the admin site. The Vite dev server does not apply it, so test with `bun run build && bun run start` or the E2E suite.

To allow a new domain:

1. Add it to the matching directive in `buildContentSecurityPolicy`, conditional on its env variable if it has one.
2. Add a case to `server/tests/http/securityHeaders.test.ts`.
3. Run the feature's E2E spec.

Embedded players are limited to `PLAYER_HOSTS` in `server/src/modules/link-preview/playerHosts.ts`, mirrored in `web/src/features/media/linkPlayer.ts`. Blocked requests show in the browser console and in the server log as `content security policy violation`. `CSP_REPORT_ONLY=1` reports without blocking.

## Single-instance assumption

Production runs [one instance](DEPLOY.md#one-instance-only). This table lists the state that lives in the process, for anyone who wants to change that. When you add state that lives in the process, add a row.

| State | Where |
| --- | --- |
| Socket.IO rooms and broadcasts (no adapter) | `realtime/socket.ts` |
| Presence, call participants, resume tokens | `modules/presence/participants.ts` |
| DM call state and ring timers | `modules/calls/dmCalls.ts` |
| Presence status and expiry | `modules/presence/userStatus.ts`, `presenceStatus.ts` |
| Login session cache (60 s) | `modules/auth/session.ts` |
| Server snapshot cache (roles, members, channels) | `modules/servers/serverAccess.ts` |
| Upload reservations and locks | `modules/attachments/uploadSession.ts` |
| Uploaded files and data exports | `./uploads`, `EXPORT_DIR` |
| Profile edit queue | `modules/presence/profileQueue.ts` |
| Turbo grants | `modules/turbo/turboRepository.ts` |
| Flood control, link preview quota and cache | `realtime/floodControl.ts`, `modules/link-preview/` |
| Embed backfill, retention and orphan sweeps | `modules/messages/messageEmbeds.ts`, `modules/retention/`, `modules/attachments/orphanSweeper.ts` |

Already shared through PostgreSQL: login attempt limits, the outbox, user-pair locks and the report-resolution lock.

## Troubleshooting

- `docker ps -a` shows which containers run, and `docker logs <name>` shows why one failed.
- If port 5432, 7880–7882 or 8025 is taken, look for another local service or a running E2E stack.
