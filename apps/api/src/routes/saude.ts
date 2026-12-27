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

saudeRoutes.get('/status', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>()
    return c.json({ api: 'operacional', banco: 'operacional', verificadoEm: new Date().toISOString() })
  } catch {
    console.error(JSON.stringify({ nivel: 'erro', evento: 'status_banco_indisponivel' }))
    return c.json({
      api: 'operacional',
      banco: 'indisponivel',
      verificadoEm: new Date().toISOString()
    })
  }
})
