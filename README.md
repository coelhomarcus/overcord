<p align="center">
  <img src="web/public/logo.svg" alt="Overcord" width="96">
</p>
<h1 align="center">Overcord</h1>
<p align="center"><b>Chat e chamadas para quem você conhece</b></p>

<p align="center">
  <a href="#-recursos"><b>Recursos</b></a> •
  <a href="#-instalação"><b>Instalação</b></a> •
  <a href="docs/DEVELOPMENT.md"><b>Desenvolvimento</b></a> •
  <a href="https://github.com/coelhomarcus/overcord/issues"><b>Issues</b></a>
</p>

O Overcord é um projeto de código aberto, totalmente self-hosted, sem fins lucrativos e voltado a estudos. Crie sua própria instância para conversar com amigos em mensagens diretas ou em servidores privados. A interface é em português.

## 🌟 Recursos

- **Chat:** mensagens diretas e canais com busca, respostas, reações, mensagens fixadas e salvas, anexos e mensagens de voz.
- **Voz e vídeo:** canais de voz, chamadas por DM, câmera, compartilhamento de tela e painel de sons.
- **Servidores:** categorias, cargos, permissões, convites, moderação e [webhooks](docs/WEBHOOK.md).
- **Pessoas:** amizades, bloqueios, presença, perfis e Mural com widgets.
- **Conta:** temas, notificações, gerenciamento de sessões, exportação de dados e instalação como web app (PWA).
- **Administração:** painel da instância para gerenciar contas, servidores, denúncias e auditoria.

O **Turbo** libera limites maiores, personalização de perfil e expressões de outros servidores. Para obter, **peça para o admin** da sua instância.

## ⚡ Instalação

1. Prepare o Docker e um banco PostgreSQL.
2. Copie [`.env.example`](.env.example) para `.env` e configure `APP_URL`, `DATABASE_URL` e `REGISTRATION_CODE`.
3. Siga o [guia de deploy](docs/DEPLOY.md#the-image-on-its-own) para subir a aplicação com armazenamento persistente e HTTPS.

O web, a API e o painel de administração rodam na sua infraestrutura. Para chamadas, você também pode hospedar o LiveKit. Fluxos por e-mail, notificações push e recursos como busca de GIFs e widgets usam serviços externos quando habilitados. [Integrações](docs/INTEGRATIONS.md)

## 🧰 Desenvolvimento

O [guia de desenvolvimento](docs/DEVELOPMENT.md) mostra como preparar o banco e rodar o projeto localmente.

```bash
bun run dev        # API e web em modo de desenvolvimento
bun run check      # tipos, lint, auditoria, testes e build
bun run test:e2e   # testes no navegador com Docker
```

**Tecnologias:** Bun, TypeScript, React, Vite, Tailwind CSS, Fastify, PostgreSQL, Drizzle, Socket.IO e LiveKit.

## 🤝 Contribuição e licença

Encontrou um bug ou tem uma ideia? [Abra uma issue](https://github.com/coelhomarcus/overcord/issues). Para contribuir, veja as [convenções do repositório](AGENTS.md).

Código sob a [licença MIT](LICENSE). Emojis [Twemoji](https://github.com/discord/twemoji) de Twitter, Inc. e colaboradores, sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
