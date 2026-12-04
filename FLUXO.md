# Fluxo do Nexo Assist

O Nexo Assist é um agent de service desk de TI que atende por chat. O funcionário tira dúvidas, consulta e abre chamados conversando. O analista recebe os casos transferidos, com contexto, e assume, devolve ou encerra o atendimento. Cada resposta do agent mostra o que ele entendeu, o que fez, com que confiança e por quê.

## 1. Componentes

```mermaid
flowchart LR
    U["Navegador<br/>funcionário ou analista"] --> W
    subgraph W["Next.js - apps/web"]
        direction TB
        UI["Telas: login, chat, console"]
        API["Rotas de API<br/>sessão, chat, rascunhos, console"]
        AG["Agent Mastra<br/>tools e regras"]
        AS[("schema assist")]
        UI --> API --> AG
        API --> AS
        AG --> AS
    end
    AG -- "HTTP com retry" --> T
    subgraph T["Serviço de chamados - Hono, services/tickets"]
        TS[("schema tickets")]
    end
    AS --- PG[("Postgres")]
    TS --- PG
    AG -- "saída estruturada" --> LLM["Anthropic<br/>Claude Haiku 5.5"]
```

- O agent só fala com o serviço de chamados por HTTP. Cada serviço acessa apenas o próprio schema.
- O id do funcionário vem do cookie de sessão, nunca do modelo.

## 2. Fluxo do funcionário

Login com e-mail corporativo e qualquer senha. O papel vem do cadastro: funcionário vai para `/chat`, analista para `/console`. Ao voltar, a última conversa não encerrada continua de onde parou.

A cada mensagem, o agent segue este caminho:

```mermaid
flowchart TD
    M["Mensagem do funcionário"] --> E{"Conversa com analista?"}
    E -- "sim" --> E1["Grava a mensagem e mostra no console<br/>agent não responde"]
    E -- "não" --> I{"Qual a intenção?"}
    I -- "fora de TI" --> F["Redireciona ao canal certo<br/>não abre chamado"]
    I -- "pede um analista" --> H
    I -- "dúvida" --> K["Busca na central de ajuda e responde"]
    K -- "artigo não resolve" --> N
    I -- "consulta" --> Q{"Quantos chamados abertos?"}
    Q -- "vários e sem número" --> Q1["Lista para a pessoa escolher"]
    Q -- "um ou escolhido" --> Q2["Mostra status e prazo"]
    Q2 -- "vencido" --> V["Oferece um analista"]
    V -- "aceita" --> H
    I -- "problema ou pedido" --> N["Checa chamados parecidos"]
    N --> D{"Já existe chamado<br/>aberto do mesmo problema?"}
    D -- "sim" --> U["Propõe atualizar esse chamado"]
    D -- "não" --> R{"Resolvido há até 7 dias<br/>sobre o mesmo problema?"}
    R -- "sim" --> RE["Propõe reabrir"]
    R -- "não" --> P{"Falta algum dado?"}
    P -- "sim" --> P1["Pergunta uma coisa por vez<br/>com opções rápidas"]
    P1 --> P
    P -- "não" --> C{"Prioridade Crítica<br/>ou confiança abaixo de 60%?"}
    C -- "sim" --> H["Transfere para analista<br/>com resumo e N1 ou N2"]
    C -- "não" --> RA["Mostra o rascunho"]
    U --> RA
    RE --> RA
    RA --> CF{"Funcionário confirma?"}
    CF -- "confirma" --> OK["Cria, atualiza ou reabre<br/>e informa o prazo"]
    CF -- "edita" --> P
    CF -- "cancela" --> X["Descarta o rascunho"]
```

- Nada é criado ou alterado antes do "Confirmar". Confirmar duas vezes gera um só chamado.
- Chamado resolvido há mais de 7 dias não reabre: abre-se um novo, citando o anterior.
- Mensagem com dois problemas: trata um por vez e avisa do segundo.
- Pedir o chamado de outra pessoa devolve "não encontrei esse chamado entre os seus".

## 3. Sequência de uma mensagem

```mermaid
sequenceDiagram
    actor F as Funcionário
    participant W as Rota POST /api/chat
    participant A as Agent Mastra
    participant L as Claude Haiku 5.5
    participant T as Serviço de chamados
    participant DB as Postgres assist

    F->>W: mensagem
    W->>DB: valida sessão, limite e status da conversa
    W->>A: histórico recente e resumo
    A->>L: pede a próxima ação
    L-->>A: chama uma tool
    W-->>F: chip de ação em tempo real
    A->>T: GET tickets ou kb/search, com retry
    T-->>A: resultado
    A->>A: aplica regras: prioridade, prazo, duplicidade
    A->>L: resultado da tool
    L-->>A: texto e saída estruturada
    W-->>F: texto em streaming e card
    A->>DB: grava a decisão e as mensagens
    W-->>F: evento de decisão e fim
```

- Os eventos do stream (SSE) são `action`, `text`, `card`, `decision`, `done` e `error`.
- Os passos da decisão são gravados pelo código das tools, não pelo modelo.
- Respostas que não precisam do modelo, como status e prazo, saem por template.

## 4. Estados da conversa

```mermaid
stateDiagram-v2
    [*] --> agent
    agent --> waiting_analyst: transferência
    waiting_analyst --> with_analyst: analista assume
    waiting_analyst --> agent: analista devolve
    with_analyst --> agent: analista devolve
    with_analyst --> closed: analista encerra
    waiting_analyst --> closed: analista encerra
    agent --> closed: funcionário inicia nova conversa
    closed --> [*]
```

| Estado | Agent responde | Funcionário escreve | Analista |
|---|---|---|---|
| `agent` | sim | sim | só vê |
| `waiting_analyst` | não | sim, vai para o console | pode assumir, devolver ou encerrar |
| `with_analyst` | não | sim, vai para o console | responde, devolve ou encerra |
| `closed` | não | não; abre-se nova conversa | só leitura |

A transferência pode ocorrer a pedido, por prioridade Crítica, por confiança abaixo de 60% ou por prazo vencido aceito pela pessoa. O nível é N2 quando a prioridade é Crítica, o chamado está vencido ou a central de ajuda já falhou; senão, N1. É só um rótulo: a fila é única.

## 5. Fluxo do analista

```mermaid
flowchart TD
    L["Lista de conversas<br/>Todas, Para você, Com o agent, Minhas"] --> S["Abre a conversa<br/>histórico, resumo do caso, chamados do funcionário"]
    S --> T{"Assumir"}
    T -- "primeiro a clicar" --> W["Status with_analyst<br/>agent pausado"]
    T -- "outro já assumiu" --> E["409: já assumida por outro analista"]
    W --> R["Responde ao funcionário"]
    R --> W
    W --> D["Devolver ao agent<br/>retoma com o histórico"]
    W --> C["Encerrar<br/>próxima visita abre conversa nova"]
```

- O assumir é um update condicional sobre `conversations.version`, então só um analista vence a disputa.
- A lista atualiza por polling a cada 3 s.
- O detalhe da decisão abre inline em cada mensagem do agent.
- O analista só vê os chamados do funcionário da conversa aberta. Funcionário em rota `/api/console/*` recebe 403.

## 6. Quem decide o quê

| Decisão | Quem decide |
|---|---|
| Intenção, dados extraídos, o que perguntar, texto da resposta | Agent (LLM) |
| Tipo (INC ou REQ), categoria | Agent propõe; o código valida o enum |
| Prioridade (impacto e urgência) | Código |
| Prazo em horas úteis e se está vencido | Código |
| Chamado duplicado | Código |
| Direito de reabrir (até 7 dias) | Código |
| Transferência por Crítica, vencido ou confiança abaixo de 60% | Código |
| Nível N1 ou N2 | Código |
| Dono do chamado e privacidade | Código, pelo cookie |
| Limite de 30 mensagens e rate limit | Código |

## 7. Falhas

- **Serviço de chamados instável:** timeout de 3 s e 3 tentativas com backoff. Se ainda falhar, o rascunho continua salvo e aparece "Tentar de novo". A criação é idempotente.
- **LLM falhou ou estourou o tempo:** mensagem amigável, conversa intacta e decisão gravada com o erro.
- **Saída do modelo fora do formato:** validação com zod e uma nova tentativa. Persistindo, transfere com confiança baixa.
- **30 mensagens do funcionário:** o envio trava e aparecem "Nova conversa" e "Falar com um analista", este com o resumo do caso.
- **Rate limit:** por usuário e IP, mais um teto diário global, contados no Postgres. Ao estourar, a resposta é 429 com mensagem clara.
