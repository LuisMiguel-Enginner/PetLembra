import { Hono } from 'hono'
import type { Env } from '../env'

export const saudeRoutes = new Hono<{ Bindings: Env }>()

/** GET /api/v1/saude — verificação de disponibilidade da API. */
saudeRoutes.get('/saude', (c) =>
  c.json({
    ok: true,
    servico: 'petlembra-api',
    versao: c.env.API_VERSION ?? 'v1',
    ambiente: c.env.ENVIRONMENT ?? 'development',
    dataHora: new Date().toISOString()
  })
)
