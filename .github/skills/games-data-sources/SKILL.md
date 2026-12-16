---
name: games-data-sources
description: Use ao integrar IGDB, Twitch ou fontes de guias/metadados de jogos ao Games Vault.
---

## IGDB e Twitch

- Use IGDB para pesquisa e metadados; mantenha cadastro manual como fallback.
- Faça chamadas IGDB a partir de backend/função serverless quando a autenticação exigir client secret.
- Guarde Twitch client secret apenas em variável de ambiente server-side. Nunca use `VITE_*` para segredos.
- Valide e limite consultas, trate erros/limites da API e não registre tokens.
- Confirme termos, limites, atribuição e permissões de imagens/metadados antes do lançamento.
- Consulte a documentação oficial: <https://api-docs.igdb.com/> e <https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/>.

## IGN e conteúdo de guias

- Não presuma que exista API pública da IGN. Verifique documentação ou autorização oficial antes de implementar integração.
- Sem interface oficial autorizada, armazene apenas links externos adicionados pelo usuário e o progresso próprio dele.
- Não automatize login, não peça senha/cookies e não faça scraping, cópia ou reprodução de walkthroughs.
- A indisponibilidade ou ausência da IGN não pode bloquear a biblioteca nem o registro manual de missões.
