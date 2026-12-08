# Integrations

The external services Overcord uses, how to configure them and what happens without them. LiveKit's settings are in [`.env.example`](../.env.example). The others are in [`.env.optional.example`](../.env.optional.example).

## Overview

| Service | Used for | Settings | Without it |
| --- | --- | --- | --- |
| [LiveKit](#livekit) | Voice, video and screen sharing | `LIVEKIT_*` | No calls |
| [Resend](#resend) | Emailed codes, alerts and notices | `RESEND_*` | No password recovery or two-step login by email |
| [Have I Been Pwned](#have-i-been-pwned) | Refusing breached passwords | None | Check skipped |
| [Web Push](#web-push) | Browser push notifications | `PUSH_VAPID_*` | No push; open tabs still get notices |
| [KLIPY](#klipy) | GIF picker | `KLIPY_API_KEY` | GIF button hidden |
| [Link previews](#link-previews) | Cards and players for links in chat | None | Built in |

Third-party pictures reach browsers through Overcord's own [media proxy](#media-proxy). Fonts are bundled. [Webhooks](WEBHOOK.md) are requests into Overcord, not calls it makes. Server requests to URLs chosen by users go through `server/src/net/safeRequest.ts`, which blocks private addresses.

## LiveKit

Carries the audio and video of every voice channel and DM call.

| Setting | Meaning |
| --- | --- |
| `LIVEKIT_URL` | The `wss://` address browsers use. It is the only LiveKit address the Content-Security-Policy allows. |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Credentials. They stay on the server. |
| `LIVEKIT_SERVER_URL` | Optional. Where the server reaches LiveKit's API, if different, such as `http://livekit:7880` on a Docker network |
| `LIVEKIT_ROOM_NAME` | Optional room prefix. Each deployment sharing a LiveKit project needs its own. Keep it stable across deploys. |
| `CALL_RECONNECT_GRACE_MS` | How long a dropped connection keeps its place in a call (3 min), so a phone that paused the page can resume |
| `CALL_RESTORE_GRACE_MS` | How long a restarted server waits for call members to come back (90 s) |

- The server gives each member a short-lived token that allows only what their permissions allow (speak, camera, screen share).
- Everyone in a call watches a screen share as soon as it starts. A viewer can choose **Stop watching** on a share and **Watch** to take it back.
- Shared screen audio is sent only where the browser can leave out the call's own sound (Windows 11, macOS 14.2+).
- For self-hosted LiveKit, publish its TCP and UDP media ports and advertise an address browsers can reach.
- Without it, the server logs `LiveKit is not configured` and calls fail.

## Resend

Sends transactional email through the Resend API, in the reader's language.

| Setting | Meaning |
| --- | --- |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Credentials and sender |
| `RESEND_API_URL` | Optional, for a [local mail sink](DEVELOPMENT.md#emailed-codes-locally) |
| `EMAIL_CONFIRMATION_REQUIRED` | `1` to [confirm emails at sign-up](DEPLOY.md#email-confirmation-at-sign-up) |

Emails sent:

- **Codes** for password recovery, email changes, two-step login, sign-in from a new browser and sensitive changes. Accounts with an authenticator app use the app instead.
- **Sign-up confirmation**, a code and a link, when confirmation is required.
- **Alerts:** new sign-in, password changed, email changed (with an undo link valid for 7 days).
- **Notices:** account deletion scheduled and done, data export ready.

Code emails are limited to 5 per 15 minutes per account, and wrong codes count toward the login attempt limits.

Without Resend, code requests fail with `email_not_configured`, two-step login by email cannot be turned on, and alerts are skipped. **Removing Resend locks out accounts that use two-step login by email.**

Resend receives the recipient, the message and, for alerts, the browser, IP address and time.

## Have I Been Pwned

Refuses new passwords found in known breaches, at sign-up, password change and password reset, through the [Pwned Passwords API](https://haveibeenpwned.com/API/v3#PwnedPasswords). Existing passwords still sign in.

- Only the first 5 characters of the password's SHA-1 hash are sent.
- If the service fails or takes over 2 seconds, the password is accepted and a warning is logged.
- `PWNED_PASSWORDS_URL` changes the address. Set it empty to turn the check off.

## Web Push

Sends browser push notifications through each browser vendor's push service.

- **Setup:** generate keys with `bunx --bun web-push generate-vapid-keys` and set `PUSH_VAPID_PUBLIC_KEY`, `PUSH_VAPID_PRIVATE_KEY` and `PUSH_VAPID_SUBJECT`. Set all three or none, and use an HTTPS `APP_URL`.
- **Keep the keys:** new keys break every existing subscription, and the keys are not in backups.
- **Content:** sender, place and up to 120 characters of text, unless the reader hides message text. Do not disturb and mute settings are respected.

## KLIPY

GIF search in the composer. Set `KLIPY_API_KEY`.

KLIPY's terms require requests to come from the browser, so GIFs are not proxied and KLIPY sees the reader's IP address. It receives a hashed customer ID, not the account ID.

## Link previews

Shows cards for links pasted in chat. The server fetches each page itself, so linked sites see the server's IP address, not the reader's.

- **Sources:** oEmbed for YouTube, Vimeo, SoundCloud, Spotify, X, TikTok and Reddit; Open Graph tags for other sites.
- **Limits:** 5 previews per message, 20 new fetches per user per minute, results cached for 6 hours.
- **Players:** YouTube, Twitch, Vimeo, SoundCloud, Streamable and X play inline, loaded from the provider only after a click. Direct video and audio links also load from their own host after a click.

## Media proxy

Serves link preview images, favicons and YouTube thumbnails from Overcord's own domain (`/api/media-proxy/…`), so they load on networks that block those hosts and the hosts never see the reader.

- Nothing to configure. Its signing key is created on first boot and stored in the database.
- Accepts only images, converts SVG to PNG and caches results in memory.
- Rate limited to 120 new images per minute per account.
- `MEDIA_PROXY=0` turns it off: browsers then load images from the original host.

When a picture is missing, the browser's network tab shows the reason on the proxy request: `502 image_unavailable`, `429 rate_limited`, `415 not_an_image` or `413 image_too_large`.

## Adding a new integration

Keep credentials on the server, route requests to user-chosen URLs through `safeRequest`, allow the host in the [Content-Security-Policy](DEVELOPMENT.md#content-security-policy), and document its settings and the data it sends here.
