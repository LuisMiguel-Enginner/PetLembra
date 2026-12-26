import { Hono } from 'hono'
import {
  AtualizarAnimalSchema,
  CriarAnimalSchema,
  ListarAnimaisSchema,
  type Animal,
  type FichaAnimal
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { hojeSaoPaulo } from '../lib/datas'
import {
  COLUNAS_ANIMAL,
  COLUNAS_CICLO,
  COLUNAS_EVENTO,
  COLUNAS_TUTOR,
  mapearAnimal,
  mapearCiclo,
  mapearEvento,
  mapearTutor,
  type LinhaAnimal,
  type LinhaCiclo,
  type LinhaEvento,
  type LinhaTutor
} from '../lib/banco'
import { exigirSessao } from '../middlewares/autenticacao'

import { limiteDoPlano, limitesDaLoja } from '../lib/plano'

export const animaisRoutes = new Hono<AppEnv>()

animaisRoutes.use('*', exigirSessao)

const COLUNAS_OPCIONAIS: Array<keyof Animal> = ['especie', 'raca', 'porte', 'nascimento', 'sexo']

/** Monta o objeto `Animal` a partir do que foi validado (omite campos vazios). */
function montarAnimal(id: string, lojaId: string, dados: Record<string, unknown>): Animal {
  const animal: Animal = {
    id,
    lojaId,
    tutorId: dados.tutorId as string,
    nome: dados.nome as string
  }
  for (const campo of COLUNAS_OPCIONAIS) {
    const valor = dados[campo]
    if (valor !== undefined && valor !== null && valor !== '') {
      ;(animal as Record<string, unknown>)[campo] = valor
    }
  }
  return animal
}

/** GET /animais — animais da loja, opcionalmente de um tutor. */
animaisRoutes.get('/', async (c) => {
  const { tutorId } = validar(ListarAnimaisSchema, c.req.query())

  const filtros = ['loja_id = ?']
  const valores: unknown[] = [c.get('loja').id]
  if (tutorId) {
    filtros.push('tutor_id = ?')
    valores.push(tutorId)
  }

  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_ANIMAL} FROM animais WHERE ${filtros.join(' AND ')} ORDER BY nome`
  )
    .bind(...valores)
    .all<LinhaAnimal>()
  return c.json<Animal[]>(results.map(mapearAnimal))
})

/** GET /animais/:id — ficha com tutor, plaquetas (ciclos) e linha do tempo. */
animaisRoutes.get('/:id', async (c) => {
  const lojaId = c.get('loja').id
  const id = c.req.param('id')

  const linhaAnimal = await c.env.DB.prepare(
    `SELECT ${COLUNAS_ANIMAL} FROM animais WHERE id = ? AND loja_id = ?`
  )
    .bind(id, lojaId)
    .first<LinhaAnimal>()
  if (!linhaAnimal) throw naoEncontrado('Animal não encontrado.')

  const linhaTutor = await c.env.DB.prepare(
    `SELECT ${COLUNAS_TUTOR} FROM tutores WHERE id = ? AND loja_id = ?`
  )
    .bind(linhaAnimal.tutor_id, lojaId)
    .first<LinhaTutor>()
  if (!linhaTutor) throw naoEncontrado('Tutor do animal não encontrado.')

  const hoje = hojeSaoPaulo()
  const { results: ciclos } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_CICLO} FROM ciclos WHERE animal_id = ? AND loja_id = ?
     ORDER BY data_compra DESC, criado_em DESC`
  )
    .bind(id, lojaId)
    .all<LinhaCiclo>()

  const { results: eventos } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_EVENTO} FROM eventos WHERE animal_id = ? AND loja_id = ?
     ORDER BY data DESC, criado_em DESC`
  )
    .bind(id, lojaId)
    .all<LinhaEvento>()

  const ficha: FichaAnimal = {
    animal: mapearAnimal(linhaAnimal),
    tutor: mapearTutor(linhaTutor),
    plaquetas: ciclos.map((ciclo) => mapearCiclo(ciclo, hoje)),
    linhaDoTempo: eventos.map(mapearEvento)
  }
  return c.json(ficha)
})

/** POST /animais — cadastra um animal para um tutor da loja. */
animaisRoutes.post('/', async (c) => {
  const dados = validar(CriarAnimalSchema, await corpoJson(c)) as Record<string, unknown>
  const lojaId = c.get('loja').id

  const tutor = await c.env.DB.prepare('SELECT id FROM tutores WHERE id = ? AND loja_id = ?')
    .bind(dados.tutorId, lojaId)
    .first()
  if (!tutor) throw validacao({ campos: { tutorId: 'Tutor não encontrado nesta loja.' } })

  const { animais: maximo } = await limitesDaLoja(c.env.DB, lojaId)
  if (maximo !== null) {
    const uso = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM animais WHERE loja_id = ? AND ativo = 1')
      .bind(lojaId)
      .first<{ n: number }>()
    if ((uso?.n ?? 0) >= maximo) throw limiteDoPlano(`Seu plano permite ${maximo} animais.`)
  }

  const id = crypto.randomUUID()
  const agora = agoraIso()
  await c.env.DB.prepare(
    `INSERT INTO animais
       (id, loja_id, tutor_id, nome, especie, raca, porte, nascimento, sexo, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(
      id,
      lojaId,
      dados.tutorId,
      dados.nome,
      dados.especie ?? null,
      dados.raca ?? null,
      dados.porte ?? null,
      dados.nascimento ?? null,
      dados.sexo ?? null,
      agora,
      agora
    )
    .run()

  return c.json<Animal>(montarAnimal(id, lojaId, dados), 201)
})

const COLUNA_POR_CAMPO: Record<string, string> = {
  nome: 'nome',
  especie: 'especie',
  raca: 'raca',
  porte: 'porte',
  nascimento: 'nascimento',
  sexo: 'sexo'
}

/** PATCH /animais/:id — atualiza os dados do animal. */
animaisRoutes.patch('/:id', async (c) => {
  const dados = validar(AtualizarAnimalSchema, await corpoJson(c)) as Record<string, unknown>
  const lojaId = c.get('loja').id

  const atribuicoes: string[] = []
  const valores: unknown[] = []
  for (const [campo, coluna] of Object.entries(COLUNA_POR_CAMPO)) {
    if (dados[campo] !== undefined) {
      atribuicoes.push(`${coluna} = ?`)
      valores.push(dados[campo] ?? null)
    }
  }
  if (atribuicoes.length === 0) {
    throw validacao({ campos: { _: 'Informe ao menos um campo para atualizar.' } })
  }

  atribuicoes.push('atualizado_em = ?')
  valores.push(agoraIso(), c.req.param('id'), lojaId)

  const resultado = await c.env.DB.prepare(
    `UPDATE animais SET ${atribuicoes.join(', ')} WHERE id = ? AND loja_id = ?`
  )
    .bind(...valores)
    .run()
  if (resultado.meta.changes === 0) throw naoEncontrado('Animal não encontrado.')

  const linha = await c.env.DB.prepare(
    `SELECT ${COLUNAS_ANIMAL} FROM animais WHERE id = ? AND loja_id = ?`
  )
    .bind(c.req.param('id'), lojaId)
    .first<LinhaAnimal>()
  if (!linha) throw naoEncontrado('Animal não encontrado.')
  return c.json<Animal>(mapearAnimal(linha))
})
