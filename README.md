# Global Finance

Um app de finanças pessoais para brasileiros — no Brasil primeiro, e para
quem vive fora depois (o Reino Unido é o primeiro destino no radar).

A ideia é simples: ver todas as suas contas num lugar só, em moedas
diferentes, sem precisar somar real com libra na cabeça. Você conecta
(como? ainda não — leia a seção "o que falta"), importa o extrato, o app
categoriza, e você acompanha para onde o dinheiro está indo — e para onde
você quer que ele vá.

## Prévia

Depois que o workflow de GitHub Pages rodar, a prévia fica em
https://viniciusrolt.github.io/global-finance-v2/ — é só abrir o link e
mandar para quem quiser ver como o app está ficando. Cada push na branch
`main` publica uma prévia nova automaticamente.

É o export web do frontend (o visual e as telas do app). Por enquanto o
login e os dados dependem da API (backend), que ainda não está publicada —
então a prévia mostra as telas e a tela de login, mas entrar com a conta
de demonstração só funciona com a API rodando localmente.

Para ativar a prévia (só uma vez, pelo dono do repositório): no GitHub,
em Settings → Pages → Build and deployment → Source: GitHub Actions.
O workflow sozinho não ativa o Pages — sem esse passo, o link dá 404.

## O que já funciona

- **Cadastro e login** com JWT e senha com hash (bcrypt). Rotas de
  transações e contas exigem token e só enxergam os dados do usuário
  logado.
- **Segurança da conta**: o cadastro pede **confirmação de e-mail**
  com código de 6 dígitos (só o hash fica no banco, expira em 15
  minutos, com limite de tentativas e de reenvio a cada 60s); login
  de e-mail não confirmado é recusado e leva à tela de confirmação.
  Depois de entrar, o app **sugere ativar a verificação em duas
  etapas pelo Google Authenticator** (TOTP, sem SMS): card discreto e
  dispensável na Visão geral, ativação em Configurações > Segurança
  com QR code ou chave manual, e o login passa a pedir o código do
  autenticador. Desativar exige senha ou código válido. Tentativas
  erradas seguidas de login bloqueiam a conta por 15 minutos.
  O envio do código é por **SMTP** (`SMTP_HOST`, `SMTP_PORT`,
  `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` no `backend/.env`); sem SMTP,
  nenhum e-mail sai — em desenvolvimento o código aparece no log do
  servidor só para teste local, e em produção é obrigatório configurar
  um SMTP real antes de abrir para usuários. Usuários antigos e a
  conta demo do seed já nascem com e-mail verificado.
- **Contas** em várias moedas (BRL, GBP, USD, EUR). O saldo de cada conta
  é guardado em **centavos** (inteiro), nunca em `float` — dinheiro em
  ponto flutuante arredonda errado, e arredondar dinheiro errado é o tipo
  de bug que ninguém perdoa. Dá para **desvincular** uma conta na tela de
  Contas: ela sai do app e o saldo deixa de contar nos totais (as
  transações dela saem junto, pelo cascade do banco). Nada é apagado no
  banco da pessoa — é só o vínculo aqui.
- **Transações** com criação manual, listagem por categoria e resumo do
  mês. A categoria pode ser corrigida na tela, e a correção vira uma
  **regra**: da próxima vez que aparecer um "IFOOD" ou "UBER", o app já
  categoriza sozinho.
- **Importação de extrato (CSV)**: você cola o extrato no formato
  `data;descricao;valor` e o backend importa, ignora duplicatas (mesma
  conta + data + valor + descrição) e categoriza automaticamente.
- **Conversor de moedas** usando a API pública do Frankfurter, com a
  última taxa salva no banco para quando estiver sem internet. Taxas são
  guardadas em *micro-unidades* (taxa × 1.000.000, inteiro), pelo mesmo
  motivo dos centavos — e uma linha por par de moedas por data de
  cotação, sem duplicar o histórico a cada chamada.
- **Metas vinculadas via Open Finance**: nome, valor alvo em centavos,
  moeda, prazo e a conta/caixinha vinculada. A progressão acompanha o
  saldo da conta vinculada — a pessoa aplica no banco e, na
  sincronização, a meta atualiza sozinha. O Open Finance via agregador é
  só leitura: o app não move dinheiro nem cria caixinha, e por isso não
  existe botão de "adicionar valor" na meta. Desvincular a conta não
  apaga a meta; ela só passa a mostrar "Sem conta vinculada".
- **Dashboard** com saldo por moeda (sem somar BRL com GBP — isso seria
  mentir), transações recentes e gastos por categoria no mês.
- **Sugestões da IA** na Visão geral e **Conselheiro de IA** (item "IA"
  na barra inferior): respostas e cards calculados de forma
  determinística a partir das transações, contas e metas reais do
  usuário — quem calcula é o sistema, a IA só explica, sempre com a
  base curta do cálculo. Sem chave de LLM, sem API externa, sem número
  inventado, sem recomendação de investimento e sem mover dinheiro.
  Ex.: categoria que subiu no mês com a conta de direcionar um
  percentual para uma meta e os dias que o prazo encurta; previsão de
  fechamento do mês; quanto dá pra guardar; gasto fora do padrão.
- **Planos Basic/Plus (modelo proposto, em conversa entre os sócios)**:
  Basic com 1 conta vinculada por país (quem mora fora consegue 1 no
  Brasil + 1 no país onde vive), 1 meta e Conselheiro limitado
  (proposta: 10 perguntas/mês); Plus com contas e metas ilimitadas,
  Conselheiro liberado e todas as sugestões personalizadas. Os limites
  vivem num lugar só (`backend/src/plans/planos.ts`) porque o limite de
  contas do Basic ainda será fechado com o sócio, e o **preço do Plus
  está em definição — não há cobrança real nem gateway de pagamento**.
  Ao bater num limite, o app mostra o convite ao Plus. A conta de
  demonstração do seed é Plus só para demonstração. Para testar os dois
  planos localmente, `ALLOW_DEV_PLAN_SWITCH=true` libera
  `POST /plans/dev/alternar`; sem essa variável, ninguém vira Plus por
  esse caminho.

## Design

O visual segue o Figma "Projeto global finance": tema escuro, fonte Inter,
fundo `#0F1217`, cartões `#1A1C21`, destaque menta `#21D499` e texto
secundário `#80808C`. Os tokens estão em `frontend/src/constants/cores.ts`.
Em telas largas na web o app mostra a sidebar do Figma à esquerda; no
celular, a navegação é a barra inferior. As telas Investimentos e
Relatórios do Figma não existem no MVP — o app tem Conversor no lugar.

## Como rodar localmente (5 passos)

Pré-requisitos: Node 22+, npm e Docker (só para o Postgres).

```bash
# 1. Banco de dados
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run start:dev        # API em http://localhost:3000

# 3. Frontend (num segundo terminal)
cd frontend
cp .env.example .env
npm install
npm run dev:lan          # ou: npm run dev:tunnel (veja abaixo)
```

4. Abra o app no Expo Go (escaneie o QR code) ou no navegador
   (`npm run web`).
5. Crie uma conta na tela de cadastro e pronto — você é o usuário #0.
   Ou use a conta de demonstração, na tela de login: e-mail
   `demo@globalfinance.app`, senha `demo1234` (só para teste, com dados
   fictícios). Para criá-la no banco: `cd backend && npm run seed`
   (a senha pode ser trocada com `DEMO_PASSWORD` no `.env`).

> Navegação por mês: no Dashboard, toque na pill do mês (ou nas setas
> ‹ ›) para ver meses anteriores — saldo, gráfico, gastos, transações
> e insights filtram para o mês escolhido. Meses sem transações
> mostram o dashboard vazio, sem números inventados.

> No celular, `EXPO_PUBLIC_API_URL` precisa ser o **IP do seu PC na rede
> Wi-Fi** (ex.: `http://192.168.0.10:3000`), não `localhost`. Se o QR code
> não conectar, leia `frontend/TROUBLESHOOTING.md` — é o guia do bloqueio
> que travou o teste no iPhone em setembro de 2026.

## Deploy de teste na Railway (sem cartão)

Preparado, mas **ainda não publicado** — o cadastro é do dono do
repositório. A Railway tem plano Free com US$ 5 de crédito de uso por
mês, sem cartão de crédito, com até 3 serviços: cabe a API NestJS +
PostgreSQL. Limites honestos: os serviços **dormem após 5–10 minutos**
sem uso (a primeira abertura demora) e, se o crédito do mês acabar,
param até o ciclo seguinte. É para testar com dados fictícios, não para
produção.

Passo a passo:

1. Crie a conta na Railway com o GitHub (sem cartão).
2. Novo projeto a partir deste repositório
   (`ViniciusRolt/global-finance-v2`), com um serviço de **root
   directory `backend/`**. O `backend/railway.json` já diz para buildar
   pelo `backend/Dockerfile` e iniciar com
   `npx prisma migrate deploy && node dist/main` — as migrations rodam
   antes de a API subir.
3. Adicione o **PostgreSQL** de um clique no mesmo projeto.
4. Variáveis do serviço da API:
   - `DATABASE_URL` — referência à variável do serviço Postgres
     (`${{Postgres.DATABASE_URL}}`), nunca colada à mão;
   - `NODE_ENV=production`;
   - `JWT_SECRET` — gere um valor aleatório na hora (nunca no código);
   - `JWT_EXPIRATION=7d`;
   - `FRONTEND_URL` — origem exata da prévia web, para fechar o CORS;
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` —
     envio do código de confirmação de e-mail no cadastro. Sem SMTP,
     cadastro novo não recebe código (a conta demo do seed já nasce
     verificada).
   A porta vem de `PORT`, que a Railway injeta e a API já lê.
5. Gere um domínio público para o serviço da API (Settings → Networking).
6. Rode o seed **uma vez** para criar a conta de demonstração com dados
   fictícios (ex.: pela Railway CLI, a partir de `backend/`:
   `railway run npm run seed`). Antes de qualquer uso real, apague a
   conta demo e o botão de demonstração.
7. Aponte o frontend para a API publicada:
   `EXPO_PUBLIC_API_URL=https://<dominio-da-api>` no build web/mobile, e
   teste o login demo de ponta a ponta antes de mandar o link para
   alguém.

## Estrutura do repositório

```
global-finance-v2/
├── backend/            # NestJS + Prisma + PostgreSQL
│   ├── prisma/         # schema + migrations (dinheiro em centavos)
│   └── src/
│       ├── auth/       # JWT + bcrypt, confirmação de e-mail, 2FA (TOTP)
│       ├── users/      # perfil, contas, dashboard
│       ├── transactions/ # CRUD, resumo, importação CSV
│       ├── categories/ # regras de categorização
│       ├── goals/      # metas
│       ├── plans/      # Basic/Plus: limites (modelo proposto) e uso
│       ├── ai/         # sugestões + Conselheiro (determinístico)
│       ├── exchange/   # Frankfurter + cache de taxas
│       ├── open-finance/ # adapter stub (ainda não implementado)
│       └── common/     # money.ts, categorias.ts
├── frontend/           # Expo (SDK 57) + React Native + Expo Router
│   └── src/app/(tabs)/ # Overview, Contas, Transações, Conversor, Metas, IA
├── docker-compose.yml  # Postgres local (API opcional via profile)
└── README.md
```

## O que ainda falta

- **Conexão bancária de verdade (Open Finance / Pluggy / Belvo).** Hoje
  só existe importação manual de CSV. Existe um *adapter stub* em
  `backend/src/open-finance/` marcando onde essa integração vai entrar —
  ele não faz nada ainda, de propósito.
- **Cobrança do Plus e decisão comercial final.** O modelo Basic/Plus
  existe no código como proposta (limites centralizados, preço em
  definição), mas não há gateway de pagamento, assinatura nem preço
  fechado — e o limite de contas do Basic ainda será conversado entre
  os sócios. Relatório mensal, histórico completo/exportação e
  simulação de prazo aparecem na tela do Plus como itens do plano,
  ainda sem implementação completa.
- **Testes automatizados.** Não há testes ainda — nem de unidade, nem
  end-to-end. Isso precisa existir antes de qualquer beta com usuários
  reais.
- **Deploy / hospedagem.** Nada em produção ainda. O caminho preparado
  é o deploy de teste na Railway (sem cartão), descrito na seção
  "Deploy de teste na Railway" acima — falta o cadastro do dono e os
  passos de lá. Também existe um `render.yaml` na raiz (Postgres + API
  + site estático no Render), mas o Render pediu cartão para
  verificação de identidade, então ele ficou como alternativa parada.
  Antes de qualquer uso real: segredo JWT de verdade, CORS fechado
  (`FRONTEND_URL`), e nada de credencial em `.env` commitado.
- **Teste num iPhone físico.** O guia de troubleshooting existe, mas
  ninguém testou o app num aparelho real ainda — só no navegador e no
  emulador.

## Bloqueios conhecidos

- **QR code do Expo no iPhone (set/2026):** o app não conectava no
  iPhone, aparentemente por problema de rede. Guia de solução em
  `frontend/TROUBLESHOOTING.md` (`npm run dev:lan` / `npm run dev:tunnel`).
- **Geração do Prisma Client:** o README original marcava isso como
  pendente. Hoje `npx prisma generate` faz parte do fluxo de setup e o
  `schema.prisma` já gera o client sem erro — mas rode o comando depois
  de qualquer mudança no schema.
- **Hospedagem indefinida:** beta fechado previsto para 2026, lançamento
  comercial em 2027. Nada decidido ainda.

## Como contribuir

1. Clone o repositório e siga os 5 passos acima.
2. Crie uma branch com o nome do que você vai fazer
   (`git checkout -b feat/categorias`).
3. Rode `npm run build` no backend e `npm run typecheck` no frontend
   antes de abrir o PR — os dois precisam passar.
4. Não commite `.env`, `node_modules` nem `dist/` (o `.gitignore` já
   cobre isso, mas confira com `git status`).
5. Dinheiro sempre em centavos. Se você se pegar escrevendo `Float`
   num campo de valor, pare e reveja.

## Licença

Projeto pessoal, ainda sem licença definida.
