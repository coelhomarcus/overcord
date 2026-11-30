<p align="center">
  <img src="web/public/logo.svg" alt="Overcord" width="96">
</p>
<h1 align="center">Overcord</h1>
<p align="center"><b>Chat e chamadas para quem você conhece</b></p>

<p align="center">
  <a href="https://overcord.app"><b>Acessar</b></a> •
  <a href="#-recursos"><b>Recursos</b></a> •
  <a href="docs/DEVELOPMENT.md"><b>Desenvolvimento</b></a> •
  <a href="https://github.com/coelhomarcus/overcord/issues"><b>Issues</b></a>
</p>

<br />

O Overcord é um lugar para conversar e fazer chamadas com os amigos, em **[overcord.app](https://overcord.app)**. Converse por mensagem direta ou crie servidores privados com canais de texto e de voz, cargos e convites. Não existe diretório público de servidores: as pessoas entram por um amigo ou por um link de convite. A interface é em português.

## 🌟 Recursos

**Chat**
- Mensagens diretas e servidores privados com canais de texto, organizados em categorias.
- Respostas, reações, edições, exclusões, menções (membros, cargos, `@everyone`, `@here`) e `||spoilers||`.
- Busca de mensagens com filtros de autor, canal, tipo de conteúdo, menções e datas. Enter busca com os filtros escolhidos; as setas e o Espaço escolhem uma sugestão no campo de busca.
- Mensagens fixadas por canal e por DM, e mensagens salvas privadas.
- Anexos, mensagens de voz e cartões de link com players do YouTube e da Twitch.
- Um player de vídeo com atalhos de teclado e picture-in-picture, e um visualizador de mídia com zoom e uma faixa de miniaturas.
- Emojis, GIFs e figurinhas, além de emojis e figurinhas próprios de cada servidor. Os de um servidor vão nas conversas dele; com o Turbo, em qualquer conversa e nas DMs. Mensagens antigas continuam mostrando o que foi enviado, mas ao editar uma delas, o que você não pode mais usar vira texto.
- Marcadores de não lidas sincronizados entre abas e dispositivos.

**Voz e vídeo**
- Canais de voz e chamadas por DM entre duas pessoas, com câmera e compartilhamento de tela.
- Escolha **Assistir** (o ícone de olho) no centro do bloco ou da miniatura de um compartilhamento de tela para começar o vídeo e o áudio compartilhado. Até lá o bloco mostra uma imagem escurecida e desfocada do compartilhamento, atualizada a cada poucos segundos. Quem assiste continua assistindo quando quem apresenta troca de fonte. Microfones e câmeras chegam automaticamente. O vídeo da tela se adapta ao layout e à conexão de quem assiste, inclusive em tela cheia e picture-in-picture. Ele pausa quando sai da vista, e o áudio compartilhado continua tocando.
- Uma chamada por conta: toda aba e todo dispositivo mostram a chamada em que você está, e podem assumi-la depois de perguntar.
- Um soundboard por servidor, usável nas chamadas dele. Com o Turbo, os sons dos seus servidores tocam em qualquer chamada, inclusive por DM.

**Servidores**
- Cargos, permissões por canal, links de convite, expulsões e banimentos.
- Clique com o botão direito ou pressione e segure um servidor, uma categoria, um canal ou um membro para ver as ações. O botão Mais ações e Shift+F10 abrem o mesmo menu. Canais e categorias podem ser editados ou excluídos por quem tem permissão. Excluir uma categoria move os canais dela para a lista sem categoria e mantém as permissões deles.
- Arraste canais de texto e de voz para reordenar cada tipo ou mover um canal entre categorias. Em telas de toque ou pelo teclado, use o menu do canal. Mover mantém as regras de acesso do canal.
- Modelos de servidor para começar rápido.
- Registro de auditoria de moderação e de mudanças nas configurações.
- Webhooks para que deploys, monitores e outros serviços publiquem num canal ([guia](docs/WEBHOOK.md)).

**Pessoas**
- Amigos pelo `@usuário` exato, pedidos de amizade e bloqueio. As listas de amigos e de mensagens diretas oferecem ações por botão direito, toque longo ou teclado.
- Presença (disponível, ausente, não perturbe, invisível) e status personalizados.
- Atividade: o app desktop mostra no seu perfil, nas listas de membros e no Ativo agora dos seus amigos o que você está jogando ou usando, inclusive o que os jogos mandam pelo Rich Presence do Discord. Dá para desligar ou limitar por jogo.
- Um perfil com contas conectadas e um Mural de widgets: MyAnimeList, GitHub, jogos do IGDB, Steam, Twitch e o seu próprio tempo de jogo.
- Insígnias de Desenvolvedor e Apoiador para quem contribuiu ou ajudou a manter o projeto, concedidas pelo painel de administração. Clicar numa insígnia lista todas as insígnias da conta.

**Turbo**
- O Turbo é o plano pago do Overcord, que ajuda a pagar os servidores, o armazenamento e as chamadas. Ele libera um estilo para o seu nome, um tema para o seu perfil, arquivos de até 256 MB, transmissão de tela em até 1440p a 60 fps, emojis, figurinhas e sons dos seus servidores em qualquer conversa, imagens sem compactar e uma insígnia Turbo no perfil, que aparece enquanto o Turbo durar, por R$ 14,90 por mês.
- Personalização do perfil: o editor do perfil tem uma coluna Personalizar perfil, com a cor da faixa para todo mundo e, com o Turbo, o estilo do nome exibido e o tema do perfil. Em telas largas, a coluna se recolhe em uma aba de pincel na borda esquerda do perfil, e o perfil volta à largura normal. O estilo do nome junta uma de 12 fontes a um efeito (Sólido, Gradiente, Neon, Desenho, Pop, Gummy ou Prism), cada um com suas cores e predefinições. O tema pinta o perfil inteiro com duas cores, de cima para baixo: o perfil completo, o card de membros do servidor, o painel ao lado das DMs e o card do menu de status. O nome estilizado aparece no perfil, nas mensagens e na lista de DMs; nos servidores só a fonte aparece, e o nome fica com a cor do cargo. Sem o Turbo, a Prévia do Turbo deixa experimentar tudo no próprio perfil, sem salvar. Quando o Turbo acaba, o estilo e o tema somem e voltam com o próximo Turbo.
- Dá para pagar de duas formas: pagamento único, que libera 1 mês por Pix ou cartão e não renova sozinho, ou mensal, uma assinatura no cartão que renova todo mês até você cancelar.
- A página Turbo fica logo abaixo de Amigos, na lista de mensagens diretas. Ela explica por que o Turbo existe, mostra o que ele libera, os planos e uma comparação do plano grátis com o Turbo, além das dúvidas mais comuns. Onde algo só existe com o Turbo, o Overcord marca com o selo Turbo e explica o que ele libera. O pagamento por Pix e cartão ainda vai abrir; por enquanto, a equipe concede o Turbo pelo painel de administração.

**Feedback, suporte e avisos**
- A página Feedback fica abaixo do Turbo, na lista de mensagens diretas. Nela você manda uma ideia, um problema ou outra coisa pelo botão Novo feedback, e acompanha cada envio: a situação (enviado, em análise, aprovado ou recusado) e a resposta da equipe. Quando a equipe responde ou muda a situação, um ponto aparece no botão Feedback até você abrir a página.
- Nas configurações, a seção Suporte (a última da lista) abre tickets para pedir ajuda ou tirar dúvidas, e também abre pelo ícone de suporte ao lado da Caixa de Entrada, na barra do topo. Cada ticket tem um tipo (dúvida, problema, conta ou outro), um assunto e uma conversa com a equipe, escrita como no chat (Enter envia, Shift+Enter quebra a linha), e mostra a situação: aberto, em andamento, aguardando você ou resolvido. Quando a equipe responde ou muda a situação, um ponto aparece no ícone de suporte até você ler. Responder um ticket resolvido o reabre.
- A conta oficial do Overcord manda avisos e novidades para todo mundo, como a conta do sistema no Discord. As mensagens chegam numa DM com ela, com notificação e o selo OFICIAL ao lado do nome. Ela não recebe respostas, pedidos de amizade nem chamadas.

**Notificações**
- Web Push para mensagens, menções, pedidos de amizade e convites, além de um contador de não lidas no ícone do app.
- Nível de notificação e silenciamento por servidor, canal e DM.

**Conta**
- O cadastro pode exigir a confirmação do e-mail: a conta só passa a existir quando a pessoa digita o código ou abre o link enviado. A tela de espera reenvia o e-mail, deixa corrigir um endereço digitado errado e entra sozinha quando o link é aberto em outro aparelho. Se o envio falhar ou o prazo de 24 horas passar, o cadastro continua guardado e basta pedir um novo e-mail. Contas que já existiam não precisam confirmar nada. [Como ativar](docs/DEPLOY.md#email-confirmation-at-sign-up)
- Login em duas etapas com um app autenticador (Microsoft Authenticator, Google Authenticator e outros, com códigos de recuperação de uso único) ou por e-mail, avisos de login e uma lista de sessões ativas que você pode encerrar.
- Sem o login em duas etapas, entrar por um navegador que não usou a conta nos últimos 30 dias pede um código enviado ao e-mail da conta antes de abrir a sessão. O navegador em que a conta foi criada ou a senha foi redefinida já fica lembrado.
- Um navegador lembrado no login ainda consegue entrar ou recuperar a conta quando outras pessoas esgotaram o limite de tentativas da conta. [Limites contra força bruta](docs/DEVELOPMENT.md#brute-force-limits)
- Troca de e-mail com aviso ao endereço antigo, que por 7 dias tem um link para desfazer a troca: a conta volta para ele, recebe uma senha nova e todos os dispositivos são desconectados.
- Troca de nome de usuário e de senha (o e-mail da conta é avisado de toda troca ou redefinição de senha), exclusão da conta e download dos seus dados, protegido pela senha.
- Senhas que já apareceram em vazamentos de dados são recusadas no cadastro, na troca e na redefinição de senha. A verificação usa o [Have I Been Pwned](docs/INTEGRATIONS.md#have-i-been-pwned) sem enviar a senha.
- Temas, densidade, fontes, formato de hora e sons de notificação, sincronizados entre os seus dispositivos.
- Ilustrações de estado vazio discretas, em tons de cinza do tema escolhido e com opacidade reduzida.
- Instalável como web app (PWA), com compartilhar para o Overcord no Android.
- O web app abre na raiz do domínio. Links antigos com `/app` redirecionam para os endereços novos.

**Administração**
- Um painel de administração num endereço próprio, com login em duas etapas obrigatório por app autenticador, para gerenciar usuários, suas insígnias e o Turbo de cada conta (por 1 dia, 1 semana, 1 mês ou até uma data), servidores, webhooks, denúncias, histórico de auditoria e uploads. Cada conta tem uma prévia do perfil igual à que as pessoas veem no Overcord e a lista das suas conexões, que o painel pode sincronizar de novo ou remover. A página de conexões mostra quanto o servidor busca de Steam, Twitch, GitHub e dos outros serviços.
- O painel abre com o total de contas e as contas novas por dia em 30 dias, ao lado de contas online, chamadas ativas e servidores. Os gráficos mostram medidores de capacidade de conexões e de armazenamento, os picos de chamadas da semana e a fila de denúncias por situação, ao lado da atividade recente de auditoria e da saúde dos serviços. A página Sistema acrescenta medidores de capacidade e contas por situação. Todo gráfico mostra o valor de um dia ao passar o mouse e lista seus valores para leitores de tela. O painel usa um tema claro, com painéis brancos sobre fundo cinza, destaque verde-limão e quantidades desenhadas com hachuras. A barra do topo mostra a foto de perfil da conta conectada, e a barra lateral vira um menu de navegação em telas menores.
- **Chamadas e transmissões** mostra totais ao vivo de chamadas ativas, contas em chamadas e telas transmitindo vídeo. Vídeo pausado sai do total. Dois gráficos de linha mostram os maiores números observados em cada dia nos últimos sete dias, no fuso de Belém. Lacunas indicam dias sem observações. A aba Sistema mostra a capacidade de conexões e de armazenamento, notificações pendentes e com falha, e o tempo no ar do servidor.
- **Suporte** lista os tickets por situação e tipo, com a conversa mais recente primeiro. Em cada um, a equipe lê a conversa, responde e muda a situação; a pessoa vê a resposta no app na hora, assinada como Equipe Overcord.
- **Feedback** lista o que as pessoas mandaram, por situação e tipo. Em cada um, a equipe muda a situação e escreve uma resposta, que a pessoa vê no app na hora.
- No app, quem é administrador apaga qualquer mensagem que consegue ver e remove anexos e prévias de link de qualquer mensagem. Imagens, vídeos e arquivos removidos saem do armazenamento, como quando o próprio autor apaga. A mensagem não ganha a marca de editada, e cada remoção fica no histórico de auditoria do painel.
- **Conta oficial** cria e edita a conta do Overcord (nome, foto, banner 16:9 e descrição) e envia anúncios para todas as contas ativas, com uma prévia da mensagem como as pessoas veem e o andamento da entrega de cada um.
- Backups completos baixados pelo painel como um único ZIP do banco de dados e de todos os arquivos guardados, nunca mantido no servidor.

## 🚀 Desenvolvimento

Para desenvolver, rode o frontend e o backend na sua máquina. O [guia de desenvolvimento local](docs/DEVELOPMENT.md) mostra como subir PostgreSQL, LiveKit e um coletor de e-mails com `docker run`.

O app desktop para Windows fica em `desktop/`: uma janela Electron que abre o Overcord, onde links `overcord://` abrem convites e conversas. Veja [App desktop](docs/DEVELOPMENT.md#desktop-app) para rodá-lo.

## 🧰 Comandos

```bash
bun run dev           # API e web app em modo watch
bun run dev:desktop   # o app desktop contra o servidor de desenvolvimento (antes, npm install --prefix desktop)
bun run db:seed       # contas, DMs e um servidor de exemplo no banco local
bun run check         # typecheck, lint, testes unitários e build de produção
bun run test:e2e      # navegadores de verdade contra uma stack Docker (precisa de Docker e Chrome)
```

Os testes unitários usam o test runner do Node (backend) e Vitest com React Testing Library (frontend), e não precisam de banco de dados nem de LiveKit. A suíte end-to-end (Playwright) leva várias contas por todos os recursos, por um redeploy e por uma atualização a partir da versão de produção. Todos os scripts, e o que cada spec end-to-end cobre, estão em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#scripts).

## 🛠️ Feito com

[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-14151A?style=for-the-badge&logo=bun&logoColor=white)](https://bun.com/)
[![Fastify](https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white)](https://fastify.dev/)
[![Drizzle](https://img.shields.io/badge/Drizzle-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![LiveKit](https://img.shields.io/badge/LiveKit-2B2D42?style=for-the-badge&logo=webrtc&logoColor=white)](https://livekit.io/)

## 🤝 Contribuindo

Achou um bug ou tem uma ideia? [Abra uma issue](https://github.com/coelhomarcus/overcord/issues). Antes de abrir um pull request, rode `bun run check`. Veja o [AGENTS.md](AGENTS.md) para as convenções do repositório.

## Licença

O código é aberto sob a licença [MIT](LICENSE). Rodar a sua própria instância é possível, mas não tem suporte, e o projeto não garante compatibilidade entre versões para instalações de terceiros.

As imagens de emoji são [Twemoji](https://github.com/discord/twemoji), do Twitter, Inc e outros colaboradores, sob a licença [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
