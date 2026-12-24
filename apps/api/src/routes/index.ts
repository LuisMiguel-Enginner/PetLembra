import { Hono } from 'hono'
import type { Env } from '../env'
import { saudeRoutes } from './saude'

/**
 * Agregador de rotas da API sob /api/v1.
 * Novas rotas (auth, lojas, tutores, ...) são montadas aqui nas próximas ondas.
 */
export const apiRoutes = new Hono<{ Bindings: Env }>()

apiRoutes.route('/', saudeRoutes)
