import { Hono } from 'hono'
import type { Env } from './env'
import { apiRoutes } from './routes'
import { tratarErro, type CorpoErro } from './lib/errors'

/**
 * Cria a aplicação Hono. Centraliza o tratamento de erros (JSON, sem stack
 * trace), a rota 404 e o ponto de montagem das rotas versionadas em /api/v1.
 */
export function createApp() {
  const app = new Hono<{ Bindings: Env }>()

  app.onError(tratarErro)

  app.notFound((c) =>
    c.json<CorpoErro>({ erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' } }, 404)
  )

  app.route('/api/v1', apiRoutes)

  return app
}
