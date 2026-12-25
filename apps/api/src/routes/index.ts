import { Hono } from 'hono'
import type { AppEnv } from '../tipos'
import { saudeRoutes } from './saude'
import { authRoutes } from './auth'
import { lojasRoutes } from './lojas'
import { usuariosRoutes } from './usuarios'
import { tutoresRoutes } from './tutores'
import { animaisRoutes } from './animais'
import { produtosRoutes } from './produtos'
import { eventosRoutes } from './eventos'
import { contatosRoutes } from './contatos'
import { filaRoutes } from './fila'
import { modelosRoutes } from './modelos'

/**
 * Agregador de rotas da API sob /api/v1.
 * Novas rotas (importação, relatórios, assinaturas) são montadas nas próximas ondas.
 */
export const apiRoutes = new Hono<AppEnv>()

apiRoutes.route('/', saudeRoutes)
apiRoutes.route('/auth', authRoutes)
apiRoutes.route('/lojas', lojasRoutes)
apiRoutes.route('/usuarios', usuariosRoutes)
apiRoutes.route('/tutores', tutoresRoutes)
apiRoutes.route('/animais', animaisRoutes)
apiRoutes.route('/produtos', produtosRoutes)
apiRoutes.route('/eventos', eventosRoutes)
apiRoutes.route('/contatos', contatosRoutes)
apiRoutes.route('/fila', filaRoutes)
apiRoutes.route('/modelos-mensagem', modelosRoutes)
