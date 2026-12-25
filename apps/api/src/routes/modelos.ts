import { Hono } from 'hono'
import { CriarModeloMensagemSchema, type ModeloMensagem } from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { COLUNAS_MODELO, mapearModelo, type LinhaModelo } from '../lib/banco'
import { exigirPerfil, exigirSessao } from '../middlewares/autenticacao'

export const modelosRoutes = new Hono<AppEnv>()

modelosRoutes.use('*', exigirSessao)

/** GET /modelos-mensagem — modelos da loja; o atendente lê para montar a mensagem. */
modelosRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_MODELO} FROM modelos_mensagem WHERE loja_id = ? ORDER BY padrao DESC, nome`
  )
    .bind(c.get('loja').id)
    .all<LinhaModelo>()
  return c.json<ModeloMensagem[]>(results.map(mapearModelo))
})

/** POST /modelos-mensagem — cria um modelo; restrito ao dono (configuração). */
modelosRoutes.post('/', exigirPerfil('dono'), async (c) => {
  const dados = validar(CriarModeloMensagemSchema, await corpoJson(c))
  const lojaId = c.get('loja').id
  const id = crypto.randomUUID()
  const agora = agoraIso()

  await c.env.DB.prepare(
    `INSERT INTO modelos_mensagem (id, loja_id, nome, canal, corpo, padrao, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, lojaId, dados.nome, dados.canal, dados.corpo, dados.padrao ? 1 : 0, agora, agora)
    .run()

  return c.json<ModeloMensagem>(
    {
      id,
      lojaId,
      nome: dados.nome,
      canal: dados.canal,
      corpo: dados.corpo,
      padrao: dados.padrao
    },
    201
  )
})
