import { Hono } from 'hono'
import {
  ConsultaFilaSchema,
  type ItemFila,
  type RespostaFila
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { validar } from '../lib/validar'
import { diasDaSemana, hojeSaoPaulo } from '../lib/datas'
import { estadoDaPlaqueta, montarReguaSemana } from '../lib/ciclos'
import {
  COLUNAS_ANIMAL,
  COLUNAS_CICLO,
  COLUNAS_PRODUTO,
  COLUNAS_TUTOR,
  mapearAnimal,
  mapearCiclo,
  mapearProduto,
  mapearTutor,
  type LinhaAnimal,
  type LinhaCiclo,
  type LinhaProduto,
  type LinhaTutor
} from '../lib/banco'
import { limiteDoPlano, limitesDaLoja } from '../lib/plano'
import { AppError } from '../lib/errors'
import { exigirSessao } from '../middlewares/autenticacao'

export const filaRoutes = new Hono<AppEnv>()

filaRoutes.use('*', exigirSessao)

/**
 * GET /fila — fila de chamadas do dia (padrão: hoje em America/Sao_Paulo).
 * A fila é uma consulta: ciclos abertos com data de contato até o dia pedido,
 * de tutor com consentimento e ativo, ordenados pelos mais atrasados primeiro.
 * A resposta traz também a régua da semana (segunda a domingo).
 */
filaRoutes.get('/', async (c) => {
  const { data } = validar(ConsultaFilaSchema, c.req.query())
  const lojaId = c.get('loja').id
  const hoje = data ?? hojeSaoPaulo()

  const { results: ciclos } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_CICLO} FROM ciclos
      WHERE loja_id = ? AND status = 'aberto' AND data_contato <= ?
      ORDER BY data_contato ASC, criado_em ASC`
  )
    .bind(lojaId, hoje)
    .all<LinhaCiclo>()

  const { results: animais } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_ANIMAL} FROM animais WHERE loja_id = ? AND ativo = 1`
  )
    .bind(lojaId)
    .all<LinhaAnimal>()

  const { results: tutores } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_TUTOR} FROM tutores
      WHERE loja_id = ? AND consentimento = 1 AND ativo = 1`
  )
    .bind(lojaId)
    .all<LinhaTutor>()

  const { results: produtos } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_PRODUTO} FROM produtos WHERE loja_id = ?`
  )
    .bind(lojaId)
    .all<LinhaProduto>()

  const mapaAnimais = new Map(animais.map((linha) => [linha.id, mapearAnimal(linha)]))
  const mapaTutores = new Map(tutores.map((linha) => [linha.id, mapearTutor(linha)]))
  const mapaProdutos = new Map(produtos.map((linha) => [linha.id, mapearProduto(linha)]))

  const itens: ItemFila[] = []
  for (const ciclo of ciclos) {
    const animal = mapaAnimais.get(ciclo.animal_id)
    const produto = mapaProdutos.get(ciclo.produto_id)
    if (!animal || !produto) continue
    const tutor = mapaTutores.get(animal.tutorId)
    if (!tutor) continue

    itens.push({
      ciclo: mapearCiclo(ciclo, hoje),
      animal,
      tutor,
      produto,
      estadoPlaqueta: estadoDaPlaqueta(ciclo.data_contato, hoje),
      dataContato: ciclo.data_contato
    })
  }

  const semana = diasDaSemana(hoje)
  const { results: datasDaSemana } = await c.env.DB.prepare(
    `SELECT c.data_contato AS data FROM ciclos c
       JOIN animais a ON a.id = c.animal_id
       JOIN tutores t ON t.id = a.tutor_id
      WHERE c.loja_id = ? AND c.status = 'aberto'
        AND a.ativo = 1 AND t.ativo = 1 AND t.consentimento = 1
        AND c.data_contato >= ? AND c.data_contato <= ?`
  )
    .bind(lojaId, semana[0], semana[semana.length - 1])
    .all<{ data: string }>()

  const resposta: RespostaFila = {
    itens,
    regua: montarReguaSemana(
      hoje,
      datasDaSemana.map((linha) => linha.data)
    ),
    total: itens.length
  }
  return c.json(resposta)
})

/** GET /fila/calendario?mes=AAAA-MM — quem chamar e o que vence em cada dia do mês. */
filaRoutes.get('/calendario', async (c) => {
  const mes = c.req.query('mes') ?? hojeSaoPaulo().slice(0, 7)
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new AppError('VALIDACAO', 'Mês inválido.', 400)
  const lojaId = c.get('loja').id

  const emMeses = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7))
  const { mesesCalendario } = await limitesDaLoja(c.env.DB, lojaId)
  if (emMeses(mes) - emMeses(hojeSaoPaulo()) > mesesCalendario) {
    throw limiteDoPlano(`Seu plano mostra ${mesesCalendario} meses à frente.`)
  }

  const { results } = await c.env.DB.prepare(
    `SELECT c.id AS cicloId, c.data_contato AS dataContato, c.vencimento AS dataVencimento,
            a.id AS animalId, a.nome AS animal, t.nome AS tutor, p.nome AS produto
       FROM ciclos c
       JOIN animais a ON a.id = c.animal_id
       JOIN tutores t ON t.id = a.tutor_id
       JOIN produtos p ON p.id = c.produto_id
      WHERE c.loja_id = ? AND c.status = 'aberto'
        AND a.ativo = 1 AND t.ativo = 1 AND t.consentimento = 1
        AND substr(c.data_contato, 1, 7) = ?
      ORDER BY c.data_contato, a.nome`
  )
    .bind(lojaId, mes)
    .all()

  return c.json({ mes, itens: results })
})
