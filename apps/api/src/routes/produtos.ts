import { Hono } from 'hono'
import {
  AtualizarProdutoSchema,
  CriarProdutoSchema,
  type Produto
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { COLUNAS_PRODUTO, mapearProduto, type LinhaProduto } from '../lib/banco'
import { exigirSessao } from '../middlewares/autenticacao'

export const produtosRoutes = new Hono<AppEnv>()

produtosRoutes.use('*', exigirSessao)

/** GET /produtos — catálogo da loja (ativos e inativos), em ordem alfabética. */
produtosRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_PRODUTO} FROM produtos WHERE loja_id = ? ORDER BY nome`
  )
    .bind(c.get('loja').id)
    .all<LinhaProduto>()
  return c.json<Produto[]>(results.map(mapearProduto))
})

/** POST /produtos — cadastra um produto com tipo e duração. */
produtosRoutes.post('/', async (c) => {
  const dados = validar(CriarProdutoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id
  const id = crypto.randomUUID()
  const agora = agoraIso()

  await c.env.DB.prepare(
    `INSERT INTO produtos (id, loja_id, nome, tipo, duracao_dias, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(id, lojaId, dados.nome, dados.tipo, dados.duracaoDias, agora, agora)
    .run()

  return c.json<Produto>(
    {
      id,
      lojaId,
      nome: dados.nome,
      tipo: dados.tipo,
      duracaoDias: dados.duracaoDias,
      ativo: true
    },
    201
  )
})

const COLUNA_POR_CAMPO: Record<string, string> = {
  nome: 'nome',
  tipo: 'tipo',
  duracaoDias: 'duracao_dias',
  ativo: 'ativo'
}

/** PATCH /produtos/:id — atualiza nome, tipo, duração ou situação do produto. */
produtosRoutes.patch('/:id', async (c) => {
  const dados = validar(AtualizarProdutoSchema, await corpoJson(c)) as Record<string, unknown>
  const lojaId = c.get('loja').id

  const atribuicoes: string[] = []
  const valores: unknown[] = []
  for (const [campo, coluna] of Object.entries(COLUNA_POR_CAMPO)) {
    const valor = dados[campo]
    if (valor !== undefined) {
      atribuicoes.push(`${coluna} = ?`)
      valores.push(coluna === 'ativo' ? (valor ? 1 : 0) : valor)
    }
  }
  if (atribuicoes.length === 0) {
    throw validacao({ campos: { _: 'Informe ao menos um campo para atualizar.' } })
  }

  atribuicoes.push('atualizado_em = ?')
  valores.push(agoraIso(), c.req.param('id'), lojaId)

  const resultado = await c.env.DB.prepare(
    `UPDATE produtos SET ${atribuicoes.join(', ')} WHERE id = ? AND loja_id = ?`
  )
    .bind(...valores)
    .run()
  if (resultado.meta.changes === 0) throw naoEncontrado('Produto não encontrado.')

  const linha = await c.env.DB.prepare(
    `SELECT ${COLUNAS_PRODUTO} FROM produtos WHERE id = ? AND loja_id = ?`
  )
    .bind(c.req.param('id'), lojaId)
    .first<LinhaProduto>()
  if (!linha) throw naoEncontrado('Produto não encontrado.')
  return c.json<Produto>(mapearProduto(linha))
})
