---
name: react-vite
description: Use ao criar ou alterar componentes React, hooks, estado ou configuração Vite do Games Vault.
---

## Regras

- Use componentes funcionais e hooks; extraia lógica reutilizável em hooks ou módulos de domínio quando fizer sentido.
- Use `import.meta.env` para configuração cliente; nunca use `process.env` no frontend.
- Mantenha tipos explícitos e TypeScript estrito.
- Separe estado de servidor (Firebase/IGDB) do estado efêmero da interface.
- Inclua estados de carregamento, erro, vazio e indisponibilidade externa.
- Mantenha navegação e formulários acessíveis e responsivos.
- Não exponha client secret da Twitch/IGDB ao frontend.
