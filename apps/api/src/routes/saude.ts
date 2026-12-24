import { Hono } from 'hono'
import type { AppEnv } from '../tipos'

export const saudeRoutes = new Hono<AppEnv>()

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
