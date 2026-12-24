import { Hono } from 'hono'
import type { AppEnv } from '../tipos'
import { saudeRoutes } from './saude'
import { authRoutes } from './auth'
import { lojasRoutes } from './lojas'
import { usuariosRoutes } from './usuarios'

/**
 * Agregador de rotas da API sob /api/v1.
 * Novas rotas (tutores, animais, ...) são montadas aqui nas próximas ondas.
 */
export const apiRoutes = new Hono<AppEnv>()

apiRoutes.route('/', saudeRoutes)
apiRoutes.route('/auth', authRoutes)
apiRoutes.route('/lojas', lojasRoutes)
apiRoutes.route('/usuarios', usuariosRoutes)
