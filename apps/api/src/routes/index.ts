import { Hono } from 'hono'
import type { AppEnv } from '../tipos'
import { saudeRoutes } from './saude'
import { openapiRoutes } from './openapi'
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
import { importacaoRoutes } from './importacao'
import { relatoriosRoutes } from './relatorios'
import { assinaturasRoutes } from './assinaturas'
import { plataformaRoutes } from './plataforma'
import { lgpdRoutes } from './lgpd'

/**
 * Agregador de rotas da API sob /api/v1.
 */
export const apiRoutes = new Hono<AppEnv>()

apiRoutes.route('/', saudeRoutes)
apiRoutes.route('/', openapiRoutes)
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
apiRoutes.route('/importacao', importacaoRoutes)
apiRoutes.route('/relatorios', relatoriosRoutes)
apiRoutes.route('/assinaturas', assinaturasRoutes)
apiRoutes.route('/plataforma', plataformaRoutes)
apiRoutes.route('/lgpd', lgpdRoutes)
