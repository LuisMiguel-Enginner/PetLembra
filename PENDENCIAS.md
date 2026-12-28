# Pendências e decisões

Registro de decisões que faltavam no documento mestre e de itens a confirmar.
Cada item traz o contexto, a decisão tomada e o que ainda precisa de confirmação.

## Onda 1 — fundação

- **Node/pnpm ausentes na máquina.** O ambiente não tinha Node.js nem pnpm instalados.
  Instalado Node.js LTS (v26.15.1) via winget e pnpm 9.15.9 via npm global.
  Ação pendente do usuário: nenhuma. Documentado apenas para rastreabilidade.
- **Versões do stack.** Fixadas versões LTS/estáveis: Nuxt 4, Vue 3.5, Tailwind 3.4,
  Hono 4, Zod 3. `packageManager` fixado em `pnpm@9.15.9`.
- **Estrutura de srcDir do Nuxt 4.** O Nuxt 4 usa `app/` como diretório de código por
  padrão; portanto componentes, páginas e layouts ficam em `apps/web/app/**`.
- **Mocks no front.** Na Onda 1, enquanto as rotas de negócio não existiam,
  `runtimeConfig.public.usarMocks` era `true` e as telas usavam mocks tipados. Na
  Onda 3 as rotas reais do núcleo chegaram e o `usarMocks` foi **removido**: as
  telas falam com a API real. Os mocks de `~/lib/api/mocks` ficam apenas como
  referência dos contratos.
- **Aviso do `vue-tsc`.** O `typecheck` do `apps/web` emite um aviso não fatal
  (`[Vue] Load plugin failed: vue-router/volar/sfc-route-blocks`), causado por um
  descompasso de versão entre `vue-tsc` e `vue-router`. Não impede a checagem de tipos
  nem os testes; reavaliar na Onda 5 (B16) ao fixar versões no CI.
- **Identificação do D1 no `wrangler.toml`.** O `database_id` está como placeholder
  (`00000000-...`). Precisa ser substituído pelo ID real do D1 antes do deploy (Onda 5).
- **Segredos.** `JWT_SECRET`, chaves do Asaas e credenciais de e-mail ficam em
  `wrangler secret` / variáveis de ambiente. Nada vai para o repositório.

## Onda 2 — acesso

- **Limite de iterações do PBKDF2 no Workers (B4).** Confirmado: o `crypto.subtle`
  do Cloudflare Workers limita o PBKDF2 a **100.000 iterações** por chamada de
  `deriveBits/deriveKey` (proteção contra DoS). Adotado PBKDF2-HMAC-**SHA-256** com
  **100.000 iterações**, salt aleatório de 16 bytes por usuário e hash de 32 bytes,
  ambos em base64. *Observação:* há uma proposta aberta para elevar o teto a 1M;
  reavaliar quando/se entrar no runtime estável.
- **Segredo do JWT em desenvolvimento.** O `JWT_SECRET` é obrigatório. Em produção
  vem de `wrangler secret put`. Para desenvolvimento local (`wrangler dev`) existe
  um valor em `.dev.vars` (arquivo ignorado pelo Git). Testes injetam o segredo
  diretamente no `env`. Sem segredo, a API falha fechada (500).
- **Dados de demonstração.** Os arquivos `0002_dados_ficticios.sql` e
  `0003_senhas_demonstracao.sql` ficam em `apps/api/seed`, fora das migrações
  aplicadas em produção. `db:seed:local` os executa apenas no D1 local e contém
  credenciais conhecidas para testes. Para criar o administrador de produção,
  `apps/api/scripts/criar-admin.mjs` gera SQL com senha definida pelo operador.
- **Login do admin da plataforma.** O perfil `admin_plataforma` autentica sem
  loja (`loja: null`) e acessa o painel `/admin`. Em produção, a conta é criada
  manualmente com `apps/api/scripts/criar-admin.mjs`; não há administrador
  demonstrativo nas migrações.
- **Recuperação de senha sem provedor de e-mail.** Não há provedor de e-mail
  configurado nesta onda. A rota gera o token de uso único e o registra apenas o
  hash; em ambiente diferente de produção, o link de redefinição é escrito no
  `console.log` (sem expor existência do e-mail na resposta HTTP). O envio real de
  e-mail fica para quando houver provedor.
- **Logo da loja.** O arquivo é validado (PNG, JPEG ou WebP, até 2 MB), gravado no
  R2 em `lojas/{lojaId}/logo.{ext}` e servido por `GET /api/v1/lojas/atual/logo`.
  O campo `logoUrl` guarda a URL absoluta montada a partir de `APP_URL`.
- **Infraestrutura de testes da API.** Os testes com banco usam `miniflare`
  (D1 e R2 locais, em memória) aplicando as migrações reais; os testes de rota
  seguem passando um `env` controlado ao `app.request(...)`.
- **Sessão no front (F4).** O cookie de sessão é HttpOnly e vive na API, então o
  estado do usuário é reconstruído no cliente a partir de `GET /auth/sessao`. Para
  um recarregamento de página continuar logado, o front chama a API com
  `useRequestFetch()` (repassa o cookie no SSR) e o `runtimeConfig` privado ganhou
  `apiBase` absoluto (`http://localhost:8787/api/v1` no desenvolvimento), sobrescrevível
  por `NUXT_API_BASE`. O `public.apiBase` segue relativo (`/api/v1`) no navegador.
- **3º passo do primeiro acesso (F5).** O passo "Importar clientes" usa as rotas
  existentes de prévia e confirmação do CSV. Mostra linhas válidas e erros por
  linha; a confirmação importa as linhas válidas, ignora compras já existentes e
  apresenta o resumo de tutores, animais, produtos e compras criados/reaproveitados.
  O CSV aceita vírgula ou ponto e vírgula e deve ser salvo em UTF-8.

## Onda 3 — núcleo

- **Front ligado à API real.** O `runtimeConfig.public.usarMocks` foi removido e o
  `useApi()` passou a ser um wrapper fino do cliente real, repassando o cookie de
  sessão no SSR via `useRequestFetch` (mesmo padrão de `useSessao`).
- **F9 (Produtos) — painel lateral.** O formulário usa o componente `Modal`
  compartilhado (tela cheia no celular). O layout "painel lateral fixo no
  computador" do documento mestre não foi implementado; se for necessário, ajustar
  na Onda 5 (F16) junto da revisão visual.
- **F11 (Contato) — sem rota dedicada de ciclo.** A tela usa o `ItemFila` capturado
  na tela Hoje (`useContatoPendente`) em vez de uma rota `GET /ciclos/:id`. Como
  fallback para acesso direto pela URL, ela procura o item na fila do dia; se não
  encontrar, mostra um aviso e leva de volta a Hoje.

## Onda 4 — produto

- **Checkout e teste grátis (B13).** `POST /assinaturas/escolher` só inicia o
  checkout de produção quando `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN` estão
  definidos; sem eles retorna erro antes de alterar a assinatura. A criação do
  cliente no Asaas também exige CPF/CNPJ preenchido nas configurações da loja.
  `POST /assinaturas/teste-gratis` concede, mediante escolha explícita, três dias
  sem cobrança automática e uma única vez por loja. Ao expirar, as telas da loja
  são barradas antes de renderizar; `/assinatura` e `/configuracoes` permanecem
  acessíveis. O acesso aos dados também é validado pela API.
- **Webhook do Asaas (B13).** Autenticado pelo cabeçalho `asaas-access-token`
  (`ASAAS_WEBHOOK_TOKEN`) e idempotente pelo `id` do evento (tabela `webhooks_asaas`).
  `PAYMENT_RECEIVED` → assinatura `ativa` e loja `ativa`; `PAYMENT_OVERDUE` →
  assinatura `inadimplente` e loja `bloqueada`; `SUBSCRIPTION_DELETED` → assinatura
  `cancelada` e loja `bloqueada`. Evento sem `payment.subscription` é registrado,
  mas não altera nada.
- **Acesso de loja bloqueada.** `exigirSessao` mantém `/auth`, `/assinaturas` e
  `/lojas` acessíveis para permitir login, cobrança e atualização do cadastro.
  Nas demais rotas responde `403 LOJA_INATIVA` quando a loja está bloqueada ou
  cancelada. O front barra a navegação quando a assinatura está ausente,
  inadimplente, cancelada ou com teste expirado; mantém `/assinatura` e
  `/configuracoes` acessíveis. A API também valida o acesso aos dados. A
  liberação/reativação administrativa é feita pelo painel da plataforma.
- **Painel do admin da plataforma (F14).** Vive em `/admin` com o layout próprio
  `layouts/admin.vue`. O middleware `autenticacao.global.ts` manda o
  `admin_plataforma` para `/admin` e impede que a loja acesse `/admin` (e vice-versa).
  O item "Assinatura" do menu continua apontando para `/assinatura` (lado da loja).
- **Landing de venda (F15) em `/bem-vindo`.** Rota pública (`ROTAS_PUBLICAS`), sem
  layout de app. O topo é a demonstração interativa (produto + data da compra →
  quando chamar + mensagem pronta, usando o `Plaqueta`); depois vêm "Como funciona"
  e o preço, marcado como provisório (R$ 49 a R$ 99, valores de `VALOR_PLANOS`).
  Sem depoimentos nem números inventados.
- **Contato de vendas da landing.** O botão "Falar no WhatsApp" só aparece quando
  `NUXT_PUBLIC_WHATSAPP_CONTATO` (só dígitos, com DDI/DDD) está configurado; sem
  número, a chamada principal fica com "Criar loja". Nada de número fictício no
  código.
- **Valores dos planos.** `VALOR_PLANOS` (essencial R$ 49, pro R$ 99) segue
  provisório, como no documento mestre; confirmar antes da publicação.

## Onda 5 — revisão e publicação

- **B15 — Segurança aplicada na borda (middlewares).** Em `apps/api/src/lib/seguranca.ts`:
  (1) `cabecalhosSeguranca` aplica `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  `Cache-Control: no-store` e HSTS **somente** quando `ENVIRONMENT=production`;
  (2) `corsRestrito` libera credenciais apenas para `APP_URL` (responde `Vary: Origin` e
  `OPTIONS` → 204); (3) `protecaoCsrf` recusa escrita (método não seguro) com `Origin`
  desconhecido (`403 ORIGEM_NAO_PERMITIDA`);   (4) **limite de requisições** por IP
  (janela deslizante em `Map`): `10/60s` em `/auth/`, exceto `GET /auth/sessao`,
  que usa `300/60s` para não consumir o limite de login durante verificações de sessão;
  `120/60s` no webhook do Asaas e `300/60s` no restante de `/api/v1/`. *Ressalva:* o
  contador é por isolate do Workers, ou seja, best-effort — não é um limite global; para
  um limite distribuído seria preciso Durable Objects/KV (fora do escopo desta onda).
- **B15 — Env ausente nos testes.** Os middlewares toleram `env` indefinido (optional
  chaining), permitindo que testes de rota chamem `app.request(...)` sem `env` (ex.: o
  teste de 404). Sem isso, `c.env.ENVIRONMENT` quebrava com 500.
- **B16 — OpenAPI.** `GET /api/v1/openapi.json` (e a rota irmã) servem o documento
  `3.1.0` gerado em `apps/api/src/openapi.ts`, com os caminhos principais e o schema do
  cookie `petlembra_sessao`. Há teste garantindo que o documento responde e lista
  `/auth/login` e `/plataforma/lojas`.
- **B16 — CI/CD (GitHub Actions).** `.github/workflows/ci.yml` roda `pnpm lint`,
  `pnpm typecheck` e `pnpm test` em push na `main` e em pull requests (Node 20, pnpm
  9.15.9, cache). `.github/workflows/deploy.yml` dispara via `workflow_run` do CI e só
  publica quando `conclusion == 'success'` (deploy só com CI verde): aplica
  `db:migrate:remote`, faz `wrangler deploy --env production` da API e
  `wrangler pages deploy` do build Nuxt (`NITRO_PRESET=cloudflare-pages`). Os secrets
  usados são `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
- **B16 — Backup e restauração do D1 testada.** `apps/api/scripts/d1.mjs`
  (`pnpm --filter @petlembra/api db:backup` / `db:restore`) encapsula
  `wrangler d1 export` e `wrangler d1 execute --file`. Na restauração, o SQL é tornado
  idempotente (`CREATE TABLE IF NOT EXISTS`, `CREATE ... INDEX IF NOT EXISTS`,
  `INSERT OR IGNORE INTO`) num arquivo temporário, porque o `wrangler d1 execute` cria a
  tabela `d1_migrations` antes de rodar o arquivo. Validado de ponta a ponta: apagando o
  estado local do D1 e restaurando um backup, as contagens voltaram corretas
  (`lojas=2, usuarios=3, animais=5, eventos=8`), o histórico `0001`–`0005` reapareceu e
  `db:migrate:local` respondeu "No migrations to apply!". Backups (`backup/`, `*.sql.bak`)
  estão no `.gitignore` por conterem dados reais.
- **F16 — Qualidade visual e acessibilidade.** Revisão por tela com foco em estados
  (vazio/carregando/erro), foco visível, alvos de toque e contraste. Correções:
  estados de carregamento/erro em Configurações (modelos, equipe, convites), Tutores
  (expansão de animais), Contato (fila e histórico) e ficha do animal (produtos);
  `focus-visible` em links de navegação (login/cadastro, bem-vindo, "esqueci a senha",
  logo) e em `input[type=color]`; checkboxes padronizados em `h-5 w-5` com anel de foco e
  rótulo com alvo mínimo de 44px; legendas `text-tinta/50` elevadas para `/70` (contraste
  AA sobre branco); `<main>` como landmark no layout de autenticação; `<h2>` na seção de
  resultado dos Relatórios; ajuste da régua de 7 dias (`gap`/`px`/tamanho de texto) para
  não estourar em 360px; campo de busca de Tutores sem largura mínima fixa.
- **F16 — Painel lateral de Produtos.** Mantido o `Modal` compartilhado (tela cheia no
  celular) em vez do "painel lateral fixo no computador" do documento mestre (decisão
  herdada da Onda 3); revisado quanto a foco e estados.

## A confirmar nas próximas ondas

- **Onda 4 (B13):** conferir a documentação oficial atual do Asaas (campos de webhook,
  valores de status) antes de implementar.
- **Antes do deploy (B16):** substituir o `database_id` placeholder do D1 em
  `wrangler.toml` pelo ID real, criar o R2 bucket e definir os secrets
  (`JWT_SECRET`, `ASAAS_*`, `CLOUDFLARE_*`, `NUXT_PUBLIC_WHATSAPP_CONTATO`).
- **`vue-tsc`:** reavaliar o aviso `[Vue] Load plugin failed: vue-router/volar/sfc-route-blocks`
  (descompasso de versão entre `vue-tsc` e `vue-router`); não é fatal.

## Redesign da identidade visual

- **Paleta e componentes.** O redesign usa verde `#14322b`, latão `#cfa760`,
  marfim `#f7f5f0`, tinta `#171f1c` e telha `#a83c12`. A plaqueta virou uma medalha
  redonda com argola e anel de ciclo; nome e produto completos aparecem abaixo,
  sem truncamento. O balanço ocorre ao registrar compra e respeita
  `prefers-reduced-motion`.
- **Compatibilidade visual.** As classes antigas de cor do Tailwind que ainda são
  usadas em telas não substituídas apontam para a nova paleta, evitando perder
  estilos durante a transição.
- **Migração 0006.** As lojas com os valores de marca antigos são atualizadas; cores
  personalizadas não são alteradas. A migração local foi aplicada com
  `db:migrate:local`; a remota será executada pelo deploy/migração de produção.
- **Demonstração da landing.** A demonstração usa produtos de ciclo padrão e não
  sugere recompra de ração na primeira compra.
