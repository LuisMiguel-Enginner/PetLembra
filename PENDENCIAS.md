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
- **Mocks no front.** Enquanto as rotas de negócio não existem, `runtimeConfig.public.usarMocks`
  está `true` e as telas usam os mocks tipados dos contratos. Em produção, definir
  `NUXT_PUBLIC_USAR_MOCKS=false`.
- **Aviso do `vue-tsc`.** O `typecheck` do `apps/web` emite um aviso não fatal
  (`[Vue] Load plugin failed: vue-router/volar/sfc-route-blocks`), causado por um
  descompasso de versão entre `vue-tsc` e `vue-router`. Não impede a checagem de tipos
  nem os testes; reavaliar na Onda 5 (B16) ao fixar versões no CI.
- **Identificação do D1 no `wrangler.toml`.** O `database_id` está como placeholder
  (`00000000-...`). Precisa ser substituído pelo ID real do D1 antes do deploy (Onda 5).
- **Segredos.** `JWT_SECRET`, chaves do Asaas e credenciais de e-mail ficam em
  `wrangler secret` / variáveis de ambiente. Nada vai para o repositório.

## A confirmar nas próximas ondas

- **Onda 2 (B4):** confirmar o limite máximo de iterações do PBKDF2 aceito pelo
  Cloudflare Workers e registrar aqui o valor adotado.
- **Onda 4 (B13):** conferir a documentação oficial atual do Asaas (campos de webhook,
  valores de status) antes de implementar.
