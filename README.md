<p align="center">
  <img src="web/public/logo.svg" alt="Overcord" width="96">
</p>
<h1 align="center">Overcord</h1>
<p align="center"><b>Chat and calls for people you know</b></p>

<p align="center">
  <a href="#-features"><b>Features</b></a> •
  <a href="#-installation"><b>Installation</b></a> •
  <a href="docs/DEVELOPMENT.md"><b>Development</b></a> •
  <a href="https://github.com/coelhomarcus/overcord/issues"><b>Issues</b></a>
</p>

Overcord is an open-source, self-hosted project for learning, with no commercial goals. Run your own instance to talk with friends in direct messages or private servers.

## 🌟 Features

- **Chat** with direct messages, channels, search, replies, reactions, pinned and saved messages, attachments, and voice messages.
- **Voice and video** with voice channels, direct calls, cameras, screen sharing, and a soundboard.
- **Servers** with categories, roles, permissions, invitations, moderation, and [webhooks](docs/WEBHOOK.md).
- **People** with friends, blocking, presence, profiles, and mutual friends.
- **Accounts** with themes, notifications, session management, and data export.
- **Administration** with tools to manage accounts, servers, reports, and audit logs.

English is the default for localized screens. Choose Brazilian Portuguese on the sign-in screen or under Appearance.

**Turbo** unlocks higher limits, profile customization, and access to emoji, stickers, and sounds from other servers. Ask your instance administrator for access.

## ⚡ Installation

1. Set up Docker and a PostgreSQL database.
2. Copy [`.env.example`](.env.example) to `.env` and configure `APP_URL`, `DATABASE_URL`, and `REGISTRATION_CODE`.
3. Follow the [deployment guide](docs/DEPLOY.md#the-image-on-its-own) to run the application with persistent storage and HTTPS.

The web app, API, and administration site run on your infrastructure. You can also host LiveKit for calls. Email, push notifications, GIF search, and widgets use external services when you enable them. [Integrations](docs/INTEGRATIONS.md)

## 🧰 Development

The [development guide](docs/DEVELOPMENT.md) explains how to set up the database and run the project locally.

```bash
bun run dev        # API and web app in development mode
bun run check      # type checks, lint, dependency audit, tests, and builds
bun run test:e2e   # browser tests with Docker
```

Overcord uses Bun, TypeScript, React, Vite, Tailwind CSS, Fastify, PostgreSQL, Drizzle, Socket.IO, and LiveKit.

## 🤝 Contributing and license

Found a bug or have an idea? [Open an issue](https://github.com/coelhomarcus/overcord/issues). See the [repository conventions](AGENTS.md) before contributing.

The code is available under the [MIT license](LICENSE). [Twemoji](https://github.com/discord/twemoji) artwork is by Twitter, Inc. and contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
