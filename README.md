# Nexo Assist

Agent de service desk de TI que atende por chat. O funcionário resolve dúvidas, consulta e abre chamados conversando, e o analista recebe os casos transferidos com contexto, em um console próprio.

## Como rodar

Requisitos: Node 24 (versão em `.nvmrc`), pnpm e Docker.

```bash
nvm use
docker compose up -d
cp .env.example .env   # preencha AI_API_KEY, AI_MODEL, SESSION_SECRET e TICKETS_API_TOKEN
pnpm bootstrap           # instala, aplica as migrations e carrega os dados de exemplo
pnpm dev
```

- App web: http://localhost:3007
- Serviço de chamados: http://localhost:4000
- Funcionária: `ana.souza@nexo.com.br`. Analista: `rafael.lima@nexo.com.br`. Qualquer senha serve.
- Testes: `pnpm test`.
- `TICKETS_FAILURE_RATE` no `.env` define a fração de chamadas que o serviço de chamados recusa com 503, para simular o sistema legado.

## Arquitetura

O fluxo completo, com diagramas, está em [FLUXO.md](FLUXO.md). Em resumo: o navegador fala com o Next.js, que hospeda as telas, as rotas de API e o agent. O agent consulta e altera chamados por HTTP no serviço de chamados, e os dois usam o mesmo Postgres, em schemas separados.

| Pasta | Conteúdo |
|---|---|
| `apps/web/src/app` | telas (login, chat, console) e rotas de API |
| `apps/web/src/agent` | agent Mastra, tools e regras do service desk |
| `apps/web/src/db` | schema `assist`, migrations |
| `apps/web/src/lib` | sessão, cliente do serviço de chamados, limites de uso |
| `services/tickets` | API Hono de chamados e central de ajuda; dono do schema `tickets` |
| `services/tickets/src/contracts.ts` | schemas zod da API, usados também pelo cliente |

### Decisões

- **Monorepo com dois pacotes.** A interface e o agent ficam juntos no `apps/web`. O serviço de chamados é separado e só se fala com ele por HTTP, com timeout, retry e backoff. Assim a instabilidade de um sistema legado é exercitada de verdade, e o agent pode ser testado com um servidor falso. A separação por pastas basta; pacotes extras só atrasariam a montagem.
- **Postgres com Drizzle, em dois schemas** (`tickets` e `assist`). Escolhi Postgres por quatro motivos:
  - A busca da central de ajuda usa full-text em português, com radicais e `unaccent`: "conecta" encontra "conexão". É o que permite resolver sem abrir chamado.
  - Agent e analista podem disputar a conversa. Update condicional e lock de linha resolvem isso sem travar o banco inteiro.
  - O rastro de decisão cabe em `jsonb`.
  - Há Neon para um deploy futuro e `pgvector` para uma futura busca semântica, no mesmo banco.
- **Next.js (App Router)** para telas, rotas de API e streaming por SSE em um só projeto.
- **Mastra com Claude Haiku 5.5.** O Mastra dá tools tipadas com zod. O Haiku tem baixa latência e custo baixo, o que basta para entender a intenção e conduzir a conversa. O provedor e o modelo são configuráveis em `AI_MODEL` (ex.: `google/gemini-2.5-flash`), com a chave em `AI_API_KEY`.
- **Transparência como estrutura.** Cada resposta do agent grava uma linha na tabela `decisions`. O chat mostra chips de ação em tempo real e o botão "Por quê?"; o console mostra o mesmo detalhe inline.
- **Sem fila por enquanto.** O retry do cliente e o rascunho salvo cobrem a instabilidade. O prazo vencido é calculado na leitura.

## Como o agent decide

A cada mensagem, o modelo entende a intenção e os dados do pedido, decide o que perguntar e conduz a conversa. As regras que precisam ser exatas e testáveis ficam em código, como funções puras:

- prioridade, pelo impacto e pela urgência;
- prazo em horas úteis (seg a sex, das 8h às 18h) e chamado vencido;
- duplicidade de chamado e direito de reabrir (até 7 dias);
- transferência, nível N1 ou N2 e limite de 30 mensagens;
- privacidade: o dono do chamado vem da sessão, nunca do modelo.

A confiança combina a nota do modelo com sinais do código. Abaixo de 60%, a conversa é transferida a um analista, com o resumo do caso.

Nada é criado sem confirmação: o agent mostra um rascunho e só cria, atualiza ou reabre depois do "Confirmar". Fora do escopo de TI, redireciona sem abrir chamado.

Para o usuário ver o raciocínio, os chips mostram cada passo e o "Por quê?" abre o que o agent entendeu, a ação, as opções descartadas, a confiança e sua origem, as regras aplicadas, os passos, os tokens e o custo.

## Como garantir a qualidade das decisões

- **Regras puras testadas sem modelo:** prioridade, prazo (inclusive virada de fim de semana), duplicidade e a fronteira de 7 dias para reabrir.
- **Testes da API de chamados:** privacidade (chamado de outro funcionário devolve 404) e busca da central de ajuda.
- **Testes de conversa:** assumir com concorrência (409 para o segundo analista), devolver e encerrar.
- **Cenários do agent:** mensagem esperada e ação esperada, rodados com o modelo real sob demanda por `pnpm test:agent`.
- **Saída estruturada validada com zod:** formato inválido gera uma nova tentativa; persistindo, a conversa é transferida com confiança baixa.
- **Revisão pela tabela `decisions`:** cada decisão fica consultável, o que permite auditar erros reais.

## Trade-offs

- **Polling no console, não websocket.** A cada 3 s a lista atualiza. É mais simples e funciona em serverless; o custo é um atraso de até 3 s.
- **Sem fila (BullMQ).** O funcionário vê a falha e tenta de novo, sem um chamado criado "em algum momento". Quando houver criação automática ou aviso de prazo, a fila entra.
- **Haiku, não Sonnet.** Responde mais rápido e custa cerca de um terço, mas conduz um pouco pior conversas longas. O Sonnet fica como reserva.
- **Rate limit no Postgres, não Redis.** Dispensa um serviço a mais e basta para o volume de uma avaliação.
- **Regras no código, não no modelo.** Mais código para manter, mas o resultado é determinístico, testável e explicável.
- **Login simplificado.** E-mail dos dados de exemplo e qualquer senha, com o papel vindo do cadastro.

## O que faria com mais tempo

- Busca semântica na central de ajuda com `pgvector`.
- Avisos de prazo e criação automática de chamado com BullMQ e Redis.
- Feriados no cálculo de horas úteis.
- SSO real e recuperação de senha.
- Avaliação contínua do agent, com cenários novos vindos das decisões reais.
- Painel de métricas para o gestor: resolução sem fila, confiança média e custo por conversa.

## Execução e deploy

- Por enquanto o projeto roda só localmente (Docker para o Postgres, `pnpm dev` para o app e o serviço).
- `AI_API_KEY`, `SESSION_SECRET` e `TICKETS_API_TOKEN` ficam só nas variáveis de ambiente. O `.env.example` não tem valores reais.
- O serviço de chamados exige um token de serviço e não é público.
- Proteção de custo: limite de mensagens por pessoa e por IP, teto diário geral, limite de tentativas de login e máximo de 30 mensagens por conversa.
- Próximo passo: publicar `apps/web` e `services/tickets` como dois projetos na Vercel, com Postgres no Neon. O código já está pronto para isso (conexão compatível com pooler e entrada serverless do serviço).

## Licença

Código disponível apenas para avaliação. Veja o arquivo [LICENSE](LICENSE).

---

Desenvolvido por Natan Sousa Tech
