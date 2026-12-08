# Deployment

Run your own Overcord instance with Docker, PostgreSQL and LiveKit. For local development, see [DEVELOPMENT.md](DEVELOPMENT.md).

## What gets deployed

The [`Dockerfile`](../Dockerfile) builds one image. Production runs one container from it: a single Bun process on port **3000** that serves the web app, the [administration site](#administration-site), the API, uploads and the realtime socket.

- **Dependencies:** PostgreSQL and LiveKit. Email, push, GIFs and the other [integrations](INTEGRATIONS.md#overview) are optional.
- **Health checks:** `GET /healthz` answers `200` while the process runs (the container's health check uses it). `GET /readyz` also checks the database and upload folders; point your monitoring at it.
- **Migrations** run at startup. If one fails, the process exits with the reason in the log. Set `MIGRATE_ON_BOOT=0` to run them yourself with `bun --no-env-file server/dist/db/migrate.js`.
- **Runs as uid 1000,** not root, and writes only to `/app/uploads` ([Folders and permissions](#folders-and-permissions)).
- **Memory:** each sign-in briefly uses 64 MiB for password hashing. Leave headroom for concurrent logins.

> **Upgrading past migrations 0098–0100** permanently deletes the old Wall, profile connections, game lists, activity, profile badges and feedback data. Take a [backup](#backups) first and stop the old server before upgrading. To roll back, restore that backup and redeploy the previous image.

## Before you start

You need:

- **PostgreSQL 17.** The database user needs `CREATE` on its database (no superuser), and the server needs the standard `unaccent` and `pg_trgm` extensions, which the official images include.
- **LiveKit** for voice, video and screen sharing: LiveKit Cloud or self-hosted ([setup](INTEGRATIONS.md#livekit)).
- **A domain with HTTPS.** Push notifications and secure cookies need it.

Copy [`.env.example`](../.env.example) to `.env` and set:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The app's database. Add `DATABASE_SSL=1` for TLS. `DATABASE_POOL_MAX` (default 10) sets the number of open connections. |
| `APP_URL` | Public origin, such as `https://chat.example.com`, without a trailing slash |
| `ADMIN_URL` | Optional. The [administration site](#administration-site)'s own HTTPS origin, such as `https://admin.example.com` |
| `REGISTRATION_CODE` | The code people need to sign up. Empty means nobody can sign up. |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | The `wss://` address browsers use to reach LiveKit, and its credentials |
| `TOTP_ENCRYPTION_KEY` | `openssl rand -base64 32`. Needed for authenticator apps and the admin site. |

Keep `TOTP_ENCRYPTION_KEY` with your other secrets. It is not in backups, and without the same key every authenticator app stops working.

For email, push and other options, copy entries from [`.env.optional.example`](../.env.optional.example) and see [INTEGRATIONS.md](INTEGRATIONS.md). After the first start, [create the first administrator](#administration-site).

## Email confirmation at sign-up

Set `EMAIL_CONFIRMATION_REQUIRED=1` and configure [Resend](INTEGRATIONS.md#resend). New accounts then confirm their email with a code or link, and a pending sign-up reserves its username for 24 hours. Without Resend, sign-ups go through at once and the server logs a warning. Restart after changing it.

## The image on its own

Provision PostgreSQL and LiveKit, set up `.env`, then build and run the image behind a TLS reverse proxy:

```bash
docker build -t overcord .
mkdir -p uploads
sudo chown -R 1000:1000 uploads
docker run -d --name overcord --restart unless-stopped --env-file .env \
  -p 127.0.0.1:3000:3000 -v "$PWD/uploads:/app/uploads" \
  --security-opt no-new-privileges:true --cap-drop ALL \
  --log-opt max-size=10m --log-opt max-file=5 overcord
```

- If PostgreSQL runs on a Docker network, add `--network <name>` and use its service name in `DATABASE_URL`.
- Point the public domain, and the admin domain if set, at `127.0.0.1:3000`. The [example Caddyfile](../docker/Caddyfile) does both.
- Keep the port on loopback: the image trusts `X-Forwarded-For` from the proxy.
- The proxy must pass the original `Host` and scheme and forward WebSocket upgrades.
- With a CDN or a second proxy in front, set `TRUSTED_PROXY_HOPS` to the number of proxies (default `1`).

To move from an older bundled installation, keep its PostgreSQL data and uploads volume, or take a [backup](#backups) and restore it into the new one.

## Administration site

Set `ADMIN_URL` to enable it. It must be a different origin from `APP_URL` and use HTTPS. The same process serves it by `Host`. The admin host exposes only the admin API, and the public host answers `404` for `/admin` and `/api/admin/*`.

To create the first administrator:

1. Set `TOTP_ENCRYPTION_KEY`.
2. Sign up in the main app and set up an authenticator app in **Settings → Security**.
3. Grant access, inside the container or from a checkout:

```bash
bun --no-env-file server/dist/scripts/adminRole.js grant <username>   # in the container
bun run admin:grant <username>                                        # from a checkout
```

Administrators always sign in with their password and an authenticator code (or a recovery code), never an emailed code. Panel sessions last up to 24 hours. Granting or removing admin access, and suspending or deleting another administrator, needs a reason, the current password and an authenticator code.

If an administrator lost both their phone and recovery codes, confirm who is asking, then remove the app:

```bash
bun --no-env-file server/dist/scripts/removeAuthenticator.js <username>   # in the container
bun run auth:remove-authenticator <username>                              # from a checkout
```

To check the setup: the admin domain's `/api/admin/auth/me` answers `401` before login, the public domain answers `404` for `/admin`, and an administrator can sign in.

## Dokploy

1. Create one **Application** from the repository root, branch `main`, Dockerfile `./Dockerfile`, no build arguments. Leave **Watch Paths** empty.
2. Under **Domains**, add the `APP_URL` and `ADMIN_URL` hostnames, both on port `3000` with HTTPS.
3. Set the environment from [Before you start](#before-you-start). Keep an existing `LIVEKIT_ROOM_NAME` so calls reconnect across deploys.
4. Mount `/app/uploads` from the host. On a new install, create the folder first:

```bash
mkdir -p /srv/overcord/uploads
chown -R 1000:1000 /srv/overcord/uploads
```

5. Keep one replica.

Notes:

- **Route only through Domains.** Never edit Traefik's files by hand: one invalid file takes down every site on the server, the Dokploy panel included. If a change seems ignored, read `docker logs --tail 60 dokploy-traefik`.
- **Restart policy:** the app exits on a fatal error and expects to be restarted. Dokploy's default (`condition: any`) does that. Check it with `docker service inspect <app-name> --format '{{json .Spec.TaskTemplate.RestartPolicy}}'`.
- **Container name** changes on every deploy. Find it with `docker ps --format '{{.Names}}' | grep <app-name>`.
- **Old `/app/backups` mount:** the app no longer writes there. Copy off what you want to keep (it [restores](#restoring) as is) and remove the mount.
- **CDN:** make sure it keeps the `no-store` cache headers on `/sw.js`, so browsers see updates.

## Folders and permissions

The app writes only to `/app/uploads`: every stored file, uploads in progress (`tmp/`) and "Download my data" exports (`exports/`, set by `EXPORT_DIR`, kept 7 days). Keep it on a mounted volume.

The whole folder must belong to uid 1000, **including everything inside it**. Docker creates a missing bind mount as root, and older installs left root-owned files. With only the top folder fixed, profile pictures work but attachments and voice messages fail.

```bash
# find the host folders
docker inspect <container> --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{"\n"}}{{end}}'
# fix them (no restart needed)
chown -R 1000:1000 <each Source path>
# check
docker exec <container> sh -c 'id; ls -ld /app/uploads /app/uploads/tmp'
```

At startup, the server logs `uploads folder is not writable` if a folder is wrong.

## Updating

Deploy the new image. People stay connected through the restart:

- **Calls continue.** Media flows through LiveKit, and the server waits `CALL_RESTORE_GRACE_MS` (90 s) for everyone to reconnect to the same call.
- **Messages and uploads wait.** Messages are resent when the server is back, and uploads retry for up to 60 seconds.
- **Old tabs** keep the previous build until they reload. They are asked to reload only when a release changes the realtime protocol in an incompatible way.

How this works and how to test it: [Restarting the server during a call](DEVELOPMENT.md#restarting-the-server-during-a-call).

## Security headers

The app sets its own `Content-Security-Policy`, `X-Frame-Options: DENY` and `Strict-Transport-Security` headers. Your proxy should pass them through unchanged.

- A wrong `LIVEKIT_URL` blocks calls in the browser, because the policy allows only that address.
- Violations are logged as `content security policy violation`. A proxy or CDN that injects scripts shows up there; turn off Cloudflare's Web Analytics injection, for example.
- `CSP_REPORT_ONLY=1` reports without blocking. Details: [Content-Security-Policy](DEVELOPMENT.md#content-security-policy).

## Limits and retention

All of these settings are optional and listed in [`.env.optional.example`](../.env.optional.example). Restart after changing them.

| Setting | Default | What it limits |
| --- | --- | --- |
| `FREE_MAX_ATTACHMENT_BYTES` | 8 MiB | Attachment size without Turbo |
| `TURBO_MAX_ATTACHMENT_BYTES` | 256 MiB | Attachment size with Turbo |
| `MAX_PARTICIPANTS` | 500 | Live connections on the instance |
| `MAX_CONNECTIONS_PER_USER` | 4 | Live connections per account |
| `MAX_CONNECTIONS_PER_IP` | 20 | Live connections per address |
| `REGISTRATIONS_PER_IP_PER_HOUR` | 5 | Sign-ups per address |
| `SESSION_TTL_DAYS` | 30 | Login session lifetime |
| `SESSION_IDLE_DAYS` | 14 | Inactivity before a session ends (`0` turns it off) |

Storage is capped at 30 GB for the instance. Photos from accounts without Turbo are compressed to WebP.

A daily job deletes old rows. Each value is in days, and `0` keeps rows forever. **Admin → System** shows what the last run deleted.

| Setting | Default | What it deletes |
| --- | --- | --- |
| `AUDIT_RETENTION_DAYS` | `0` | Admin audit log |
| `SERVER_AUDIT_RETENTION_DAYS` | `90` | Each server's audit log |
| `DATA_REPAIRS_RETENTION_DAYS` | `0` | Records of legacy data repairs |
| `NOTIFICATION_READ_RETENTION_DAYS` | `30` | Read notifications |
| `NOTIFICATION_UNREAD_RETENTION_DAYS` | `90` | Unread notifications |
| `OUTBOX_RETENTION_DAYS` | `7` | Delivered outbox events |

## Backups

A backup is a single ZIP file with the database and every stored file, taken while the app runs. The server streams it straight to you and keeps no copy on disk.

```
overcord-backup-20261126T153000Z.zip
  README.txt       how to restore it
  database.dump    pg_dump, custom format
  uploads/         every stored file, without tmp/ and exports/
  manifest.json    row counts, migrations and checksums
```

Take one in either of these ways:

- **Admin site → Backup** downloads it in the browser. It asks for a reason, your password and an emailed code, and records the download in the audit log.
- **Command line** writes it to stdout:

```bash
# standalone Docker
docker exec overcord bun --no-env-file server/dist/scripts/backup.js > overcord-backup.zip
# Dokploy
docker exec $(docker ps -qf name=<app-name>) bun --no-env-file server/dist/scripts/backup.js > overcord-backup-$(date -u +%Y%m%dT%H%M%SZ).zip
```

From a checkout, `bun run backup --out <file or folder>` writes it to a file.

- **Size:** roughly the database plus the uploads.
- **Scheduled backups:** run the `docker exec` command from the host's scheduler and copy the file off the host, for example with `rclone` or `rsync`.
- **Not included:** the `.env` file (database credentials, LiveKit keys, the push VAPID keys and `TOTP_ENCRYPTION_KEY`) and LiveKit. Keep the `.env` in a secrets store.
- **Treat it like the database:** it holds password hashes and every message. Encrypt it when it leaves the machine, and restore only backups you made yourself.
- `PG_DUMP_BIN` and `PG_RESTORE_BIN` point at the PostgreSQL client tools, which must be at least as new as the server.

### Restoring

1. Install the app with its `.env`, pointing `DATABASE_URL` at a new, empty database and `UPLOAD_DIR` at an empty folder (owned by `1000:1000` in Docker).
2. With the app stopped, run the restore. Without `--confirm`, it only shows what it would do. `--confirm` must name the database in `DATABASE_URL`.

```bash
bun run restore overcord-backup.zip --confirm overcord

# standalone Docker, using the same network settings as the app
docker run --rm --env-file .env \
  -v "$PWD/uploads:/app/uploads" -v "$PWD/overcord-backup.zip:/tmp/backup.zip:ro" \
  overcord bun --no-env-file server/dist/scripts/restore.js /tmp/backup.zip --confirm overcord
```

3. Start the app. A newer version applies its migrations as usual. An older version cannot read a newer database.

The restore checks every checksum before changing anything, and refuses a database that already has tables or an uploads folder that has files. It exits `0` on success, `1` on failure, `2` without confirmation and `3` when the result does not match the manifest. A backup folder from an older version (`database.dump`, `uploads.tar.gz`, `manifest.json`) restores the same way, given the folder path.

To rehearse a restore, see [Backup scripts locally](DEVELOPMENT.md#backup-scripts-locally).

## One instance only

Run a single container. Online status, calls, caches and limits live in the process's memory, and files live on its local disk, so a second instance would not see the first one's users or calls. What would need to change: [Single-instance assumption](DEVELOPMENT.md#single-instance-assumption).

## Logs

The server writes JSON lines to stdout. Keeping them is the container runtime's job. Keep them for at most **30 days**: the `docker run` command above keeps 5 files of 10 MB, and with Dokploy or another collector, set the same limit there.

- Client IP addresses appear only on security events, such as failed logins or refused connections.
- Failed logins never log the typed username, because people sometimes type their password there.
- Browser errors appear under the `client` component.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `/readyz` answers 503 | Search the log for `not ready`. It names the failing part: `database` (unreachable or every connection busy) or `uploads` ([permissions](#folders-and-permissions)). |
| A request fails with 500 and a `requestId` | Search the log for that value as `reqId`. The `error in a route` line has the full error. |
| Attachments and voice messages fail, profile pictures work | A folder inside the uploads mount belongs to root. See [Folders and permissions](#folders-and-permissions). |
| Calls connect but nobody hears anyone | On self-hosted LiveKit, check the advertised address and the open TCP and UDP ports ([LiveKit](INTEGRATIONS.md#livekit)). |
| Calls do not connect, chat works | `LIVEKIT_URL` must be the address browsers use. The browser console shows a Content-Security-Policy error if it is wrong. Without `LIVEKIT_*`, the log says `LiveKit is not configured`. |
| Link preview pictures are missing | The container needs outbound HTTPS to the linked sites. The `/api/media-proxy/…` request in the browser shows the reason. |
| 403 on every change, or the socket refuses to connect | `APP_URL` must match the address in the browser. Add other addresses to `ALLOWED_ORIGINS`. |
| Sign-in works, but the next page is signed out | The cookie is `Secure` and the browser uses `http://`. Use HTTPS, or leave `COOKIE_SECURE=auto`. |
| The server refuses to start mentioning `PUSH_VAPID_*` or `APP_URL` | Web Push needs all three keys and an HTTPS `APP_URL`. |
