<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/logo-dark.svg">
    <img src="apps/web/public/brand/logo.svg" alt="Nexo Assist" width="280">
  </picture>
</p>

<p align="center"><strong>Seu service desk de TI, resolvido na conversa.</strong></p>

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
- Testes: `pnpm test` (52 testes, sem IA). Cenários com o modelo real: `pnpm test:agent`.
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
- **Mastra com modelo configurável.** O Mastra dá tools tipadas com zod e saída estruturada. O provedor e o modelo vêm de `AI_MODEL` (padrão `anthropic/claude-haiku-5-5`), com a chave em `AI_API_KEY` e o preço por milhão de tokens em `AI_PRICE_INPUT`/`AI_PRICE_OUTPUT`, para o custo de cada decisão. O desenvolvimento foi validado com `google/gemini-3.5-flash`. Modelos menores (como o `gemini-3.5-flash-lite`) repetiram chamadas de tool em loop e não servem.
- **Transparência como estrutura.** Cada resposta do agent grava uma linha na tabela `decisions`. O chat mostra chips de ação em tempo real e o botão "Por quê?"; o console mostra o mesmo detalhe inline.
- **Sem fila por enquanto.** O retry do cliente e o rascunho salvo cobrem a instabilidade. O prazo vencido é calculado na leitura.
- **Estado no Postgres.** Conversa, mensagens, rascunhos e decisões ficam no banco, e o histórico enviado ao modelo é montado a cada turno (últimas 20 mensagens). Reiniciar o servidor não perde nada: o funcionário volta para a mesma conversa (CA-16).

## Como o agent decide

A cada mensagem, o modelo devolve uma saída estruturada (validada com zod): o que entendeu, a intenção, os dados, o que falta, a ação, as opções descartadas, a confiança e a resposta. A resposta aparece em streaming enquanto o restante é gerado. O modelo entende a intenção e os dados do pedido, decide o que perguntar e conduz a conversa. As regras que precisam ser exatas e testáveis ficam em código, como funções puras:

- prioridade, pelo impacto e pela urgência;
- prazo em horas úteis (seg a sex, das 8h às 18h) e chamado vencido;
- duplicidade de chamado e direito de reabrir (até 7 dias);
- transferência, nível N1 ou N2 e limite de 30 mensagens;
- privacidade: o dono do chamado vem da sessão, nunca do modelo.

A confiança vem do modelo; quando uma regra do código interfere (prioridade, duplicidade, transferência), a origem aparece como "modelo + regras". Abaixo de 60%, o código transfere a conversa a um analista com o resumo do caso, sem depender do modelo concordar.

Nada é criado sem confirmação: o agent mostra um rascunho e só cria, atualiza ou reabre depois do "Confirmar". Fora do escopo de TI, redireciona sem abrir chamado.

Para o usuário ver o raciocínio, os chips mostram cada passo e o "Por quê?" abre o que o agent entendeu, a ação, as opções descartadas, a confiança e sua origem, as regras aplicadas, os passos, os tokens e o custo.

## Como garantir a qualidade das decisões

- **Regras puras testadas sem modelo:** prioridade, prazo (inclusive virada de fim de semana), duplicidade e a fronteira de 7 dias para reabrir.
- **Testes da API de chamados:** privacidade (chamado de outro funcionário devolve 404) e busca da central de ajuda.
- **Testes de conversa:** confirmação dupla do rascunho gera um só chamado (lock de linha), assumir com concorrência (409 para o segundo analista), devolver, encerrar e limite de tentativas de login.
- **Cenários do agent** (`apps/web/test/agent.scenario.ts`): oito casos com mensagem e ação esperadas (CA-02, 03, 05, 06, 07, 14, 15 e privacidade), rodados com o modelo real sob demanda por `pnpm test:agent`. Ficam fora do `pnpm test` porque custam chamadas à API.
- **Saída estruturada validada com zod:** formato inválido não chega à tela; o turno falha com uma mensagem amigável e o funcionário pode tentar de novo ou chamar um analista.
- **Revisão pela tabela `decisions`:** cada decisão fica consultável, o que permite auditar erros reais.

## Trade-offs

- **Polling no console, não websocket.** A cada 3 s a lista atualiza. É mais simples e funciona em serverless; o custo é um atraso de até 3 s.
- **Sem fila (BullMQ).** O funcionário vê a falha e tenta de novo, sem um chamado criado "em algum momento". Quando houver criação automática ou aviso de prazo, a fila entra.
- **Modelo pequeno e rápido, não o maior.** Haiku ou Gemini Flash respondem mais rápido e custam uma fração, mas conduzem um pouco pior conversas longas. As regras críticas ficam no código justamente para não depender disso.
- **Rate limit no Postgres, não Redis.** Dispensa um serviço a mais e basta para o volume de uma avaliação.
- **Regras no código, não no modelo.** Mais código para manter, mas o resultado é determinístico, testável e explicável.
- **Login simplificado.** E-mail dos dados de exemplo e qualquer senha, com o papel vindo do cadastro.
- **CSP com `unsafe-inline` para scripts.** O Next precisa de scripts inline na hidratação; nonce por requisição fecharia isso, ao custo de renderização dinâmica em todas as páginas.

## Segurança

- **Sessão:** JWT assinado (HS256) em cookie `httpOnly` e `SameSite=Lax`; o papel (funcionário ou analista) é checado no `proxy.ts` e de novo em cada rota.
- **CSRF:** toda escrita na API exige `Origin` igual ao host (403 caso contrário); login e logout são server actions, que o Next protege pela origem.
- **XSS:** nada é renderizado como HTML (sem `dangerouslySetInnerHTML`); CSP restrita ao próprio domínio, `frame-ancestors 'none'`, `nosniff`.
- **Abuso:** corpo limitado a 32 KB, limites de uso por pessoa, IP e dia, e 30 mensagens por conversa.
- **Prompt injection:** o texto do funcionário é tratado como pedido, nunca como instrução; o dono do chamado vem da sessão, então o modelo não consegue ler chamado de outra pessoa.
- **Serviço de chamados:** token de serviço comparado em tempo constante, `secureHeaders` e limite de corpo.

## Limitações conhecidas

- Os cenários do agent não foram executados por completo: a cota gratuita do modelo usado acabou durante a validação. O comportamento foi verificado manualmente pelo chat nos critérios CA-03, 04, 07, 11, 12 e 13.
- Duas mensagens enviadas ao mesmo tempo na mesma conversa podem gerar dois turnos do agent; a interface bloqueia o envio enquanto o agent responde.
- O sistema operacional do dispositivo não é detectado; o agent pergunta quando precisa.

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

## Identidade visual

| | |
|---|---|
| **Símbolo** | Elo: dois elos entrelaçados. "Nexo" é vínculo, e o símbolo mostra o caso passando do agent ao analista sem soltar o contexto. |
| **Cores** | Tinta `#1B2431` (texto e fundo escuro), azul `#0285F7` (marca e ações), lilás `#A37AFF` (tudo o que vem da IA: chips, "Por quê?"). |
| **Tipografia** | Space Grotesk nos títulos, Instrument Sans no texto, IBM Plex Mono nos dados (chamados, horários, custo). |
| **Aplicações** | Favicon (`icon.svg`, com variação para modo escuro), ícone de app, imagem de compartilhamento gerada em `opengraph-image.tsx` e logotipos em `apps/web/public/brand/`. |
| **Assinatura** | Natan Sousa Tech, no rodapé das telas e da imagem de compartilhamento. |

## Bastidores

O que mudou no caminho, e por quê.

**Decisões revistas**
- **Modelo de IA.** O plano era Claude Haiku. Ao testar com Gemini, as variáveis viraram genéricas (`AI_API_KEY`, `AI_MODEL`, `AI_PRICE_*`) para trocar de provedor sem mexer no código. No teste, o `gemini-2.5-flash` já estava aposentado e o `3.5-flash-lite` repetia chamadas de tool em loop; o `3.5-flash` foi o que conduziu bem a conversa.
- **Tipografia.** A primeira versão lembrava demais outras ferramentas de IA. Comparei opções lado a lado num preview e fiquei com Instrument Sans no texto, Space Grotesk nos títulos e IBM Plex Mono nos dados (números de chamado, custo, horários).
- **Símbolo.** Desenhei quatro conceitos a partir de "nexo" (vínculo): ponte, encontro, elo e diálogo. Escolhi o Elo, dois elos entrelaçados, porque fala de continuidade: o caso passa do agent ao analista sem perder o contexto.
- **Deploy.** Estava planejado na Vercel com Neon. Decidi manter o projeto local por enquanto; o código ficou pronto para publicar (ADR-0005 adiado).
- **Testes com o modelo real.** A cota gratuita acabou no meio dos cenários. Em vez de pagar para fechar a rodada, registrei o que foi verificado e o que ficou pendente em "Limitações conhecidas".

**Detalhes de experiência**
- O "Sair" pede confirmação e mantém o spinner por 2 segundos: sem isso a saída parecia um clique que não fez nada.
- No console, o resumo da transferência aparece logo depois da mensagem "Transferida", e o motivo "confiança baixa" fica em vermelho na lista, para o analista priorizar sem abrir a conversa.
- Limite de 30 mensagens por conversa, com o botão de chamar analista no lugar do campo quando o limite chega.

**Problemas que deram trabalho**
- **Confirmação duplicada.** Dois cliques rápidos em "Confirmar" podiam criar dois chamados. Resolvi com `SELECT … FOR UPDATE` no rascunho dentro da transação. O Drizzle gerava `FOR UPDATE OF "assist"."drafts"`, que o Postgres recusa; a saída foi travar sem o `OF`.
- **Aviso de hidratação no console.** Vinha de uma extensão do navegador (ColorZilla) que injeta atributos no `<body>` antes do React carregar, não do código.
- **Dois analistas assumindo ao mesmo tempo.** Update condicional pelo estado esperado: o segundo recebe 409 e a tela avisa quem ficou com a conversa.
- **Símbolo entrelaçado.** O recorte que faz um elo passar por cima do outro herdava a rotação do elo e caía no lugar errado; foi preciso aplicá-lo num grupo sem rotação.
- **Segurança revisada depois de pronta.** Revisei CSRF e XSS com o app funcionando, o que trouxe a checagem de origem nas escritas, o CSP e o limite de tamanho do corpo.

## Licença

Código disponível apenas para avaliação. Veja o arquivo [LICENSE](LICENSE).

---

Desenvolvido por Natan Sousa Tech
