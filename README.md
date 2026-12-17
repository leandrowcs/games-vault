# Games Vault

PWA pessoal para organizar jogos, missões e progresso. O projeto usa React, TypeScript, Vite, Firebase Authentication e Cloud Firestore.

Requer Node.js 22.12 ou superior.

## Começar

1. Crie um projeto no Firebase e registre um app Web.
2. Em **Authentication → Sign-in method**, ative **Google** e desative provedores que não serão usados. Cadastre o domínio local (`localhost`) e o domínio de produção em **Authorized domains**. Depois, crie o Firestore.
3. Copie `frontend/.env.example` para `frontend/.env.local` e preencha os valores de configuração Web do Firebase.
4. Configure as regras com o Firebase CLI:

```powershell
firebase login
firebase use --add
firebase deploy --only firestore:rules
```

5. Inicie o frontend:

```powershell
cd frontend
npm ci
npm run dev
```

O formulário permite buscar um título no IGDB e importar nome, plataformas e capa. O cadastro manual continua disponível como fallback. Status e progresso são sempre dados pessoais do jogador. Não use credenciais da IGN: o app guarda apenas links https externos e o progresso pessoal.

## Progresso e guias

No detalhe do jogo, missões podem ser organizadas por história principal, missões secundárias, desafios, colecionáveis, troféus/conquistas e outros. O progresso geral é calculado pelas missões concluídas; sem missões, usa o percentual manual persistido. Cada missão também pode ficar não iniciada, em andamento ou concluída.

O importador aceita uma missão por linha ou JSON (até 100 itens por operação), com categoria padrão configurável. Use-o apenas para checklists próprios ou conteúdo que você tenha autorização para importar. O app não lê nem extrai conteúdo de links da IGN ou de outros guias. Guias são salvos como links HTTPS externos; ao selecioná-los, um modal mostra os detalhes e abre a fonte original em uma nova aba. Há também atalhos de busca para IGN, YouTube, StrategyWiki e GameFAQs.

## Configurar a busca IGDB

1. Acesse o [Twitch Developer Console](https://dev.twitch.tv/console/apps) com sua conta Twitch e registre um aplicativo. Escolha um tipo de cliente confidencial, pois as credenciais serão usadas somente no servidor. Se o formulário exigir uma URL de redirecionamento, informe a origem do seu app; o fluxo atual de credenciais de aplicativo não usa esse redirecionamento.
2. Abra o aplicativo registrado e copie o **Client ID**. Gere um **Client Secret** no console e guarde-o em local seguro; ele não deve ser compartilhado nem adicionado ao frontend.
3. Na raiz do projeto, copie `.env.example` para `.env.local` e preencha `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET`. As variáveis `VITE_FIREBASE_API_KEY` e `VITE_FIREBASE_PROJECT_ID` também precisam apontar para o mesmo projeto Firebase usado pelo app.
4. Em produção, configure essas quatro variáveis no ambiente Vercel (Preview e Production). Configure também as seis variáveis `VITE_FIREBASE_*` em `frontend/.env.example`. O `vercel.json` instala e compila o frontend; as regras Firestore devem ser publicadas no projeto Firebase separadamente.

A IGDB usa a autenticação de aplicativo da Twitch (`client_credentials`); não é necessário criar uma chave IGDB separada. Consulte a [documentação oficial da Twitch](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/) e a [documentação da API IGDB](https://api-docs.igdb.com/). Nunca coloque `TWITCH_CLIENT_SECRET` em variáveis `VITE_*`, no navegador ou em commits. Se um segredo for exposto, revogue-o e gere outro no Developer Console.

## Vercel

Configure o repositório pela raiz e mantenha Root Directory como `.`. A função `/api/games/search` exige as credenciais Twitch e a configuração Firebase server-side; o frontend recebe apenas os resultados da busca, nunca o segredo ou o token da Twitch.

Para desenvolvimento local da função de busca, registre um app no Twitch Developer Console, copie o `.env.example` para `.env.local` na raiz e preencha as variáveis. A configuração Firebase deve apontar para o mesmo projeto do app. Rode `npx vercel dev` na raiz do repositório para servir o frontend e a rota `/api/games/search`; `npm run dev` dentro de `frontend` serve apenas o Vite e não executa funções Vercel. Nunca use `VITE_` nas credenciais Twitch.

## Scripts

```powershell
cd frontend
npm run lint
npm run test:run
npm run build
npm run test:rules
```

`test:rules` usa o emulador Firestore. O build inclui o service worker da PWA; cacheia assets estáticos, enquanto o SDK Firebase mantém dados do usuário em cache IndexedDB por conta. Mudanças locais sincronizam quando a conexão retorna; edições concorrentes no mesmo campo seguem a resolução de última gravação do Firestore.

## Segurança e configuração

- As regras Firestore restringem os documentos a `users/{uid}/games/{gameId}` e às missões desse jogo.
- O login do app usa exclusivamente o provedor Google; as regras também rejeitam sessões de outros provedores. O Firebase não limita o provedor Google a uma conta individual por meio de **Authorized domains**; para restringir a um endereço específico, é necessária uma allowlist adicional.
- O cache da PWA não intercepta nem armazena respostas de APIs autenticadas; Firestore usa o cache local do SDK.
- Valores `VITE_FIREBASE_*` são a configuração pública do app Web Firebase; não coloque service account credentials nem client secrets no frontend.
- A busca IGDB usa uma função serverless autenticada e valida a sessão Google; o segredo Twitch fica no servidor e o token de acesso não é enviado ao navegador.
- A aplicação exibe atribuição à IGDB. Revise termos, limites e permissões de uso de metadados e capas antes de disponibilizar o app publicamente.
- Guias são links externos. Não há scraping, cópia de walkthrough ou automação de login.

## Plano

Veja [docs/games-vault-plan.md](docs/games-vault-plan.md).
