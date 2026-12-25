import { Hono } from 'hono'
import type { AppEnv } from './tipos'
import { apiRoutes } from './routes'
import { tratarErro, type CorpoErro } from './lib/errors'
import {
  cabecalhosSeguranca,
  corsRestrito,
  criarLimitador,
  protecaoCsrf
} from './lib/seguranca'

/**
 * Cria a aplicação Hono. Centraliza o tratamento de erros (JSON, sem stack
 * trace), a rota 404, os middlewares de segurança e o ponto de montagem das
 * rotas versionadas em /api/v1.
 */
export function createApp() {
  const app = new Hono<AppEnv>()

  app.onError(tratarErro)

  app.notFound((c) =>
    c.json<CorpoErro>({ erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' } }, 404)
  )

  // Cabeçalhos em toda resposta; regras de borda na API versionada.
  app.use('*', cabecalhosSeguranca)
  app.use('/api/v1/*', corsRestrito)
  app.use('/api/v1/*', protecaoCsrf)
  app.use('/api/v1/*', criarLimitador())

  app.route('/api/v1', apiRoutes)

  return app
}
