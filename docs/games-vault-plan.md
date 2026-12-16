# Games Vault — plano do produto

## Visão

Aplicativo pessoal da família Vault para organizar jogos em andamento, registrar missões e acompanhar progresso. A interface será responsiva e instalável como PWA, seguindo os padrões de organização e navegação dos outros apps Vault.

## Decisões de produto

- Catálogo: IGDB para pesquisa e metadados; cadastro manual permanece disponível.
- Persistência: Firebase Authentication e Cloud Firestore desde o MVP.
- Progresso: percentual calculado pelas missões concluídas; usar percentual manual enquanto não houver missões. Guardar o valor manual para que ele possa voltar a ser usado se a lista ficar vazia.
- Guias: verificar uma integração oficialmente suportada pela IGN. Até essa confirmação, salvar/abrir links externos e manter o acompanhamento dentro do Games Vault.
- Não solicitar credenciais IGN, automatizar login, copiar ou extrair conteúdo de walkthroughs.

## MVP

1. **Biblioteca:** pesquisar e adicionar jogos, cadastrar manualmente quando necessário, registrar plataformas e filtrar por estado: Jogando, Backlog, Pausado, Concluído e Abandonado.
2. **Detalhe do jogo:** exibir arte/metadados disponíveis, estado, datas, notas, progresso e lista de missões.
3. **Missões:** criar, editar, ordenar e concluir missões; capítulo/região e link de referência são opcionais.
4. **Progresso:** mostrar missões concluídas sobre o total quando existirem missões; usar o percentual manual na ausência delas.
5. **Dashboard:** destacar jogos em andamento e mostrar totais simples da biblioteca e progresso.
6. **Conta e portabilidade:** dados isolados por usuário no Firestore e exportação JSON dos jogos e missões.
7. **PWA:** layout responsivo, estados de carregamento/erro/vazio e acesso offline aos dados sincronizados, validando gravações e sincronização posterior.

## Arquitetura sugerida

- Frontend React, TypeScript e Vite; componentes funcionais e lógica de domínio separada da interface.
- Firebase Authentication e SDK modular do Firestore.
- Documentos por usuário, por exemplo `users/{uid}/games/{gameId}`, com missões em `games/{gameId}/missions/{missionId}`.
- Regras do Firestore limitam leituras/escritas ao UID autenticado e validam os dados permitidos.
- Uma função serverless/backend faz a autenticação e as consultas à IGDB. O client secret da Twitch fica somente em variável de ambiente do servidor; nunca usar prefixo `VITE_` para segredos.
- Vercel para o frontend e funções; variáveis de ambiente documentadas em `.env.example` quando a aplicação for criada.

## Dados iniciais

**Jogo:** título, ID do provedor, URL da capa, plataformas, estado, datas de início/conclusão, percentual manual, notas e timestamps.

**Missão:** título, capítulo/região opcional, posição, estado, URL de referência e timestamps.

O percentual manual permanece armazenado mesmo quando o cálculo derivado está ativo. Se as missões forem removidas, o app volta a exibir o percentual manual; não deve sobrescrevê-lo silenciosamente.

## APIs e limites de conteúdo

- IGDB é a fonte de metadados escolhida. Antes do deploy, verificar limites, atribuição e permissões de uso de dados/imagens. A busca deve continuar funcional via cadastro manual se a API falhar.
- A autenticação Twitch Client Credentials requer que o segredo seja protegido no servidor: <https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/>. Referência da API IGDB: <https://api-docs.igdb.com/>.
- A disponibilidade de API oficial da IGN para guias ainda precisa ser confirmada. A descoberta deve usar documentação/suporte oficial. Sem integração documentada e autorizada, usar links externos para páginas públicas; não fazer scraping, copiar conteúdo ou automatizar sessão. Área pública de guias: <https://www.ign.com/wikis>.

## Etapas

1. Confirmar termos e atribuição da IGDB e verificar se a IGN oferece interface oficial utilizável.
2. Criar o esqueleto React + TypeScript + Vite + PWA e a navegação/base visual.
3. Implementar autenticação, modelo de domínio, Firestore e regras por usuário.
4. Implementar endpoint serverless de busca IGDB e entrada manual de jogos.
5. Construir biblioteca, detalhe de jogo, missões e cálculo do progresso.
6. Adicionar exportação e comportamento offline/sincronização; validar segurança, responsividade e fluxos críticos.

## Critérios de aceite

- O usuário consegue adicionar um jogo sem depender da disponibilidade da IGDB.
- Missões podem ser cadastradas e concluídas; o progresso é calculado corretamente.
- O percentual manual é preservado quando há missões e reaparece se a lista fica vazia.
- A indisponibilidade da IGDB não impede o acesso aos dados já sincronizados.
- Um usuário não consegue ler ou alterar dados de outro usuário.
- O client secret não aparece no bundle ou nas respostas entregues ao navegador.
- A integração de guias usa somente interface oficialmente autorizada; caso contrário, funciona por links externos.
- A biblioteca e as missões são utilizáveis em telas móveis e têm comportamento offline/sincronização testado.

## Referências internas

- `app_seriesvault/series-vault/README-pt-BR.md`: PWA, Firebase, funções serverless e catálogo externo.
- `app_seriesvault/series-vault/AGENTS.md`: orientações de React/Vite, Firebase, PWA e Vercel.
- `app_carvault/README.md` e `app_carvault/AGENTS.md`: experiência Vault responsiva, exportação e organização local-first.
- `app_financevault/README.md`: autenticação, Firestore, regras e validação.
