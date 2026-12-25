import { createMiddleware } from 'hono/factory'
import type { Context } from 'hono'
import type { AppEnv } from '../tipos'
import { AppError } from './errors'
import type { Env } from '../env'

/** Métodos que não alteram estado (dispensam a checagem de origem). */
const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Origens autorizadas a consumir a API com credenciais. Hoje é a URL pública do
 * app; para adicionar outra (ex.: um app nativo ou domínio antigo), inclua aqui.
 */
function origensPermitidas(env: Env | undefined): string[] {
  return [env?.APP_URL].filter((origem): origem is string => Boolean(origem))
}

/**
 * Cabeçalhos de segurança aplicados a toda resposta da API. O `no-store` evita
 * que respostas com dados de sessão fiquem em caches do navegador ou de proxies.
 */
export const cabecalhosSeguranca = createMiddleware<AppEnv>(async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'DENY')
  c.header('Referrer-Policy', 'no-referrer')
  c.header('Permissions-Policy', 'geolocation=(), microphone=(), camera=()')
  c.header('Cross-Origin-Opener-Policy', 'same-origin')
  c.header('Cache-Control', 'no-store')
  if (c.env?.ENVIRONMENT === 'production') {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
})

/**
 * CORS restrito: só devolve os cabeçalhos de permissão quando a origem é a
 * conhecida, sempre com credenciais (o cookie de sessão viaja no pedido).
 */
export const corsRestrito = createMiddleware<AppEnv>(async (c, next) => {
  const origem = c.req.header('origin')
  c.header('Vary', 'Origin')

  if (origem && origensPermitidas(c.env).includes(origem)) {
    c.header('Access-Control-Allow-Origin', origem)
    c.header('Access-Control-Allow-Credentials', 'true')
  }

  if (c.req.method === 'OPTIONS') {
    c.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS')
    c.header('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key')
    c.header('Access-Control-Max-Age', '86400')
    return c.body(null, 204)
  }

  await next()
})

/**
 * Proteção contra CSRF: em métodos que alteram estado, se o navegador enviar um
 * `Origin`, ele precisa ser o do app. Pedidos sem `Origin` (servidor a servidor,
 * webhook, testes) seguem normalmente — só não carregam o cookie da vítima.
 */
export const protecaoCsrf = createMiddleware<AppEnv>(async (c, next) => {
  if (METODOS_SEGUROS.has(c.req.method)) return next()

  const origem = c.req.header('origin')
  if (origem && !origensPermitidas(c.env).includes(origem)) {
    throw new AppError('ORIGEM_NAO_PERMITIDA', 'Origem da requisição não permitida.', 403)
  }

  await next()
})

/** Regra de limite: caminho com este prefixo, janela e máximo de pedidos. */
export interface RegraLimite {
  prefixo: string
  janelaMs: number
  maximo: number
}

/**
 * Regras padrão, da mais específica para a mais genérica (a primeira que casar
 * com o caminho vale). O acesso (auth) tem o limite mais apertado.
 */
export const REGRAS_LIMITE: RegraLimite[] = [
  // A sessão é consultada a cada tela aberta: não pode entrar no limite de login.
  { prefixo: '/api/v1/auth/sessao', janelaMs: 60_000, maximo: 300 },
  { prefixo: '/api/v1/auth/', janelaMs: 60_000, maximo: 10 },
  { prefixo: '/api/v1/assinaturas/webhook', janelaMs: 60_000, maximo: 120 },
  { prefixo: '/api/v1/', janelaMs: 60_000, maximo: 300 }
]

/** IP do cliente conforme exposto pelo Cloudflare, com alternativas usuais. */
function ipDoCliente(c: Context<AppEnv>): string | undefined {
  const direto = c.req.header('cf-connecting-ip') ?? c.req.header('x-real-ip')
  if (direto) return direto
  const encaminhado = c.req.header('x-forwarded-for')
  return encaminhado?.split(',')[0]?.trim() || undefined
}

/**
 * Limite de requisições por IP em janela deslizante, guardado em memória do
 * isolate. Como o Worker não tem KV nem Durable Object aqui, o limite é por
 * instância (best-effort) — ver PENDENCIAS.md.
 */
export function criarLimitador(regras: RegraLimite[] = REGRAS_LIMITE) {
  const historico = new Map<string, number[]>()

  return createMiddleware<AppEnv>(async (c, next) => {
    const caminho = new URL(c.req.url).pathname
    const regra = regras.find((item) => caminho.startsWith(item.prefixo))
    if (!regra) return next()

    const ip = ipDoCliente(c)
    // Sem IP do cliente não há como distinguir chamadores: não limita.
    if (!ip) return next()

    const agora = Date.now()
    const chave = `${regra.prefixo}:${ip}`
    const marcas = (historico.get(chave) ?? []).filter((t) => agora - t < regra.janelaMs)

    if (marcas.length >= regra.maximo) {
      const esperaSegundos = Math.max(1, Math.ceil((regra.janelaMs - (agora - marcas[0]!)) / 1000))
      c.header('Retry-After', String(esperaSegundos))
      throw new AppError(
        'MUITAS_REQUISICOES',
        'Muitas requisições. Tente novamente em instantes.',
        429
      )
    }

    marcas.push(agora)
    historico.set(chave, marcas)
    // Poda simples para o mapa não crescer sem limite.
    if (historico.size > 5000) historico.clear()

    await next()
  })
}
