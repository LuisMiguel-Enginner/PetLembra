import { Hono } from 'hono'
import {
  AtualizarTutorSchema,
  CriarTutorSchema,
  ListarTutoresSchema,
  type RespostaPaginada,
  type Tutor
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { COLUNAS_TUTOR, mapearTutor, type LinhaTutor } from '../lib/banco'
import { exigirSessao } from '../middlewares/autenticacao'

export const tutoresRoutes = new Hono<AppEnv>()

/** Toda rota exige sessão; o `loja_id` vem sempre dela. */
tutoresRoutes.use('*', exigirSessao)

/** GET /tutores — lista paginada com busca opcional por nome ou telefone. */
tutoresRoutes.get('/', async (c) => {
  const { pagina, porPagina, termo } = validar(ListarTutoresSchema, c.req.query())

  const filtros = ['loja_id = ?']
  const valores: unknown[] = [c.get('loja').id]
  if (termo) {
    filtros.push('(nome LIKE ? OR telefone LIKE ?)')
    valores.push(`%${termo}%`, `%${termo}%`)
  }
  const onde = filtros.join(' AND ')

  const contagem = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM tutores WHERE ${onde}`)
    .bind(...valores)
    .first<{ total: number }>()

  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_TUTOR} FROM tutores WHERE ${onde} ORDER BY nome LIMIT ? OFFSET ?`
  )
    .bind(...valores, porPagina, (pagina - 1) * porPagina)
    .all<LinhaTutor>()

  const total = contagem?.total ?? 0
  const resposta: RespostaPaginada<Tutor> = {
    itens: results.map(mapearTutor),
    total,
    pagina,
    porPagina,
    totalPaginas: Math.max(1, Math.ceil(total / porPagina))
  }
  return c.json(resposta)
})

/** GET /tutores/:id — devolve um tutor da loja da sessão. */
tutoresRoutes.get('/:id', async (c) => {
  const linha = await c.env.DB.prepare(
    `SELECT ${COLUNAS_TUTOR} FROM tutores WHERE id = ? AND loja_id = ?`
  )
    .bind(c.req.param('id'), c.get('loja').id)
    .first<LinhaTutor>()
  if (!linha) throw naoEncontrado('Tutor não encontrado.')
  return c.json<Tutor>(mapearTutor(linha))
})

/** POST /tutores — cadastra um tutor; o consentimento recebe a data de hoje. */
tutoresRoutes.post('/', async (c) => {
  const dados = validar(CriarTutorSchema, await corpoJson(c))
  const lojaId = c.get('loja').id
  const id = crypto.randomUUID()
  const agora = agoraIso()
  const consentimentoEm = dados.consentimento ? agora : null

  await c.env.DB.prepare(
    `INSERT INTO tutores
       (id, loja_id, nome, telefone, email, consentimento, consentimento_em, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(
      id,
      lojaId,
      dados.nome,
      dados.telefone,
      dados.email ?? null,
      dados.consentimento ? 1 : 0,
      consentimentoEm,
      agora,
      agora
    )
    .run()

  const tutor: Tutor = {
    id,
    lojaId,
    nome: dados.nome,
    telefone: dados.telefone,
    consentimento: dados.consentimento,
    ativo: true
  }
  if (dados.email) tutor.email = dados.email
  if (consentimentoEm) tutor.consentimentoEm = consentimentoEm
  return c.json<Tutor>(tutor, 201)
})

const COLUNA_POR_CAMPO: Record<string, string> = {
  nome: 'nome',
  telefone: 'telefone',
  email: 'email',
  ativo: 'ativo'
}

/** PATCH /tutores/:id — atualiza dados e consentimento do tutor. */
tutoresRoutes.patch('/:id', async (c) => {
  const dados = validar(AtualizarTutorSchema, await corpoJson(c)) as Record<string, unknown>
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
  if (dados.consentimento !== undefined) {
    atribuicoes.push('consentimento = ?', 'consentimento_em = ?')
    valores.push(dados.consentimento ? 1 : 0, dados.consentimento ? agoraIso() : null)
  }
  if (atribuicoes.length === 0) {
    throw validacao({ campos: { _: 'Informe ao menos um campo para atualizar.' } })
  }

  atribuicoes.push('atualizado_em = ?')
  valores.push(agoraIso(), c.req.param('id'), lojaId)

  const resultado = await c.env.DB.prepare(
    `UPDATE tutores SET ${atribuicoes.join(', ')} WHERE id = ? AND loja_id = ?`
  )
    .bind(...valores)
    .run()
  if (resultado.meta.changes === 0) throw naoEncontrado('Tutor não encontrado.')

  const linha = await c.env.DB.prepare(
    `SELECT ${COLUNAS_TUTOR} FROM tutores WHERE id = ? AND loja_id = ?`
  )
    .bind(c.req.param('id'), lojaId)
    .first<LinhaTutor>()
  if (!linha) throw naoEncontrado('Tutor não encontrado.')
  return c.json<Tutor>(mapearTutor(linha))
})
