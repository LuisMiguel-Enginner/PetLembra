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
- **Credenciais de demonstração.** A migração `0003` atualiza os usuários do seed
  para senha real `petlembra123` (PBKDF2/SHA-256, 100.000 iterações):
  `dono@amigofiel.com.br`, `dono@boiforte.com.br` e `admin@petlembra.com.br`.
  Apenas para ambiente de desenvolvimento.
- **Login do admin da plataforma.** No Onda 2, o login aceita apenas usuários com
  loja (perfis `dono` e `atendente`). O perfil `admin_plataforma` responde
  `403 ACESSO_ADMIN_INDISPONIVEL`; o painel de admin chega na Onda 4 (F14).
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
- **3º passo do primeiro acesso (F5).** A importação por CSV é a tarefa **B11 da
  Onda 4**; por isso o passo "Importar clientes" do F5 é, nesta onda, um passo
  informativo com opção de concluir depois, sem persistência.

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

- **Sincronização com o Asaas só em produção (B13).** `POST /assinaturas/escolher`
  sempre grava a assinatura localmente (status `teste` com 14 dias grátis na
  primeira vez); a chamada real ao Asaas (`/v3/customers` e `/v3/subscriptions`)
  só acontece quando `ENVIRONMENT=production` **e** `ASAAS_API_KEY` estão definidos.
  Em desenvolvimento e teste a cobrança fica apenas local. O acesso é liberado na
  escolha do plano; o bloqueio por vencimento depende do webhook (ver abaixo).
- **Webhook do Asaas (B13).** Autenticado pelo cabeçalho `asaas-access-token`
  (`ASAAS_WEBHOOK_TOKEN`) e idempotente pelo `id` do evento (tabela `webhooks_asaas`).
  `PAYMENT_RECEIVED` → assinatura `ativa` e loja `ativa`; `PAYMENT_OVERDUE` →
  assinatura `inadimplente` e loja `bloqueada`; `SUBSCRIPTION_DELETED` → assinatura
  `cancelada` e loja `bloqueada`. Evento sem `payment.subscription` é registrado,
  mas não altera nada.
- **Acesso de loja bloqueada.** `exigirSessao` responde `403 LOJA_INATIVA` quando a
  loja está bloqueada ou cancelada — inclusive em `GET /auth/sessao`. Assim, uma
  loja bloqueada não consegue reconstruir a sessão no front e é levada para
  `/entrar`. O "aviso de bloqueio" do F14 é defensivo (renderiza quando a
  assinatura aparece como `inadimplente` ou `cancelada`); a liberação/reativação
  é feita pelo painel da plataforma.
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

## A confirmar nas próximas ondas

- **Onda 4 (B13):** conferir a documentação oficial atual do Asaas (campos de webhook,
  valores de status) antes de implementar.
