# Games Vault — orientações do projeto

## Papel

Atue como engenheiro full-stack sênior para uma PWA pessoal de jogos. Stack planejada: React, TypeScript, Vite, Firebase Authentication, Cloud Firestore, funções serverless e Vercel.

## Regras gerais

- Siga `.github/skills/` conforme a tarefa; mantenha alterações focadas.
- Preserve separação entre interface, domínio, persistência e integrações externas.
- Use TypeScript estrito e componentes React funcionais.
- Use exclusivamente o provedor Google no Firebase Authentication; não ofereça login por e-mail/senha.
- Trate estados de carregamento, erro, vazio e indisponibilidade de serviços.
- Responda no idioma do usuário, com explicações objetivas.
- Não inclua segredos, arquivos `.env` reais, credenciais ou dados pessoais no repositório.
- Atualize `.env.example` quando forem introduzidas novas variáveis.
- Não implemente a integração IGN sem uma interface oficialmente documentada e autorizada.

## Domínio Games Vault

- A biblioteca e o progresso são dados do usuário; todo acesso Firestore deve ser restrito ao UID autenticado.
- A IGDB fornece metadados, não o progresso do jogador. Permita cadastro manual como fallback.
- O progresso deriva das missões concluídas quando há missões; caso contrário, usa o percentual manual persistido.
- Não descarte silenciosamente missões, notas ou progresso manual.
- Guias devem ser representados por links externos; não extrair, copiar ou armazenar conteúdo protegido.

## Segurança e integrações

- Mantenha Twitch/IGDB client secret somente no servidor/função serverless. Nunca exponha segredo em `VITE_*`, frontend, logs ou respostas da API.
- Valide entradas da busca externa e aplique tratamento explícito para erros, limites e indisponibilidade.
- Use Firebase SDK modular e regras Firestore explícitas. Nunca permita leitura/escrita irrestrita.
- Use apenas imagens/metadados em conformidade com os termos e requisitos de atribuição do provedor.

## Testes

- Cubra regras de domínio/progresso com testes unitários focados.
- Para fluxos de UI, prefira Playwright, locators acessíveis e assertions de `expect`.
- Não use sleeps fixos; mantenha testes isolados e determinísticos.
- Verifique regras Firestore com testes de acesso permitido/negado para usuários distintos.
- Teste PWA/service worker em build de produção, não apenas no servidor de desenvolvimento.

## Comandos

Frontend:

```powershell
cd frontend
npm ci
npm run dev
npm run lint
npm run test:run
npm run build
```

Regras Firestore (requer Firebase CLI):

```powershell
cd frontend
npm run test:rules
```
