---
name: vercel
description: Use ao configurar deploy, funções serverless, rotas ou variáveis de ambiente na Vercel.
---

## Regras

- Mantenha configuração de rotas e rewrites em `vercel.json` quando aplicável.
- Configure segredos e variáveis de ambiente nos ambientes da Vercel; não os versione.
- Use funções serverless para consultas IGDB que exijam Twitch client secret.
- Nunca exponha client secret em variáveis `VITE_*`, logs ou payloads enviados ao navegador.
- Documente novas variáveis em `.env.example` sem valores secretos.
- Valide deploy preview e produção com a configuração necessária.
