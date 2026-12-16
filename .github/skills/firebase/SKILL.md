---
name: firebase
description: Use ao trabalhar com Firebase Authentication, Firestore, regras ou configuração do Games Vault.
---

## Regras

- Use SDK Firebase modular v9+; não use a camada compat.
- Observe mudanças de autenticação com `onAuthStateChanged` e limpe a inscrição.
- No Games Vault, aceite somente sessões autenticadas pelo provedor Google e valide o provedor nas regras Firestore.
- Armazene dados do usuário em caminhos isolados por UID.
- Escreva regras explícitas de autorização e validação; nunca use acesso irrestrito.
- Teste leituras/escritas permitidas para o dono e negadas para outros usuários.
- Defina e valide o comportamento offline/sincronização antes de habilitar persistência local.
- Nunca coloque service account credentials no frontend ou no repositório.
