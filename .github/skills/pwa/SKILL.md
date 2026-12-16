---
name: pwa
description: Use ao configurar instalação, service worker, cache ou suporte offline do Games Vault.
---

## Regras

- Prefira `vite-plugin-pwa` e Workbox quando o app for inicializado.
- Configure o manifesto com nome, nome curto, ícones, start URL, modo standalone e cor do tema.
- Armazene assets estáticos em cache; escolha estratégias de rede conscientemente para APIs.
- Não armazene respostas autenticadas ou dados pessoais em cache compartilhado.
- Defina como mudanças feitas offline sincronizam e como conflitos são apresentados.
- Valide service worker e atualização de cache com build de produção.
