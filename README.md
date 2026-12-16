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

O cadastro manual de jogos, missões e links externos funciona sem a integração de catálogo; a busca IGDB será conectada depois da verificação de termos e atribuição. Não use credenciais da IGN: o app guarda apenas links https externos e o progresso pessoal.

## Vercel

Configure o repositório pela raiz, mantenha Root Directory como `.` e adicione as seis variáveis `VITE_FIREBASE_*` de `frontend/.env.example` ao projeto. O `vercel.json` instala e compila o frontend; as regras Firestore devem ser publicadas no projeto Firebase separadamente.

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
- IGDB/Twitch será integrado por função serverless, com segredo apenas no servidor, após confirmar termos e limites do provedor.
- Guias são links externos. Não há scraping, cópia de walkthrough ou automação de login.

## Plano

Veja [docs/games-vault-plan.md](docs/games-vault-plan.md).
