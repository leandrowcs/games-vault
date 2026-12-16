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

## Vercel

Configure o repositório pela raiz, mantenha Root Directory como `.` e adicione as seis variáveis `VITE_FIREBASE_*` de `frontend/.env.example`, além de `TWITCH_CLIENT_ID` e `TWITCH_CLIENT_SECRET`, ao ambiente Vercel (Preview e Production). O `vercel.json` instala e compila o frontend; as regras Firestore devem ser publicadas no projeto Firebase separadamente.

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
