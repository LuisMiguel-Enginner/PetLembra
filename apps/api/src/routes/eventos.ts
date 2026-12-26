import { Hono, type Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import {
  CorrigirEventoSchema,
  CriarEventoSchema,
  EstornarEventoSchema,
  JANELA_VOLTOU_COMPRAR_DIAS,
  NATUREZAS_EVENTO,
  TIPOS_EVENTO,
  type Evento,
  type Produto
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { somarDias } from '../lib/datas'
import { calcularDataContato, calcularDuracaoDias, calcularVencimento } from '../lib/ciclos'
import {
  COLUNAS_EVENTO,
  COLUNAS_PRODUTO,
  mapearEvento,
  mapearProduto,
  type LinhaEvento,
  type LinhaProduto
} from '../lib/banco'
import { exigirSessao } from '../middlewares/autenticacao'

export const eventosRoutes = new Hono<AppEnv>()

eventosRoutes.use('*', exigirSessao)

async function carregarProduto(db: D1Database, lojaId: string, id: string): Promise<Produto | null> {
  const linha = await db
    .prepare(`SELECT ${COLUNAS_PRODUTO} FROM produtos WHERE id = ? AND loja_id = ?`)
    .bind(id, lojaId)
    .first<LinhaProduto>()
  return linha ? mapearProduto(linha) : null
}

async function carregarEvento(db: D1Database, lojaId: string, id: string): Promise<LinhaEvento | null> {
  return db
    .prepare(`SELECT ${COLUNAS_EVENTO} FROM eventos WHERE id = ? AND loja_id = ?`)
    .bind(id, lojaId)
    .first<LinhaEvento>()
}

async function animalPertenceALoja(db: D1Database, lojaId: string, id: string): Promise<boolean> {
  const linha = await db
    .prepare('SELECT id FROM animais WHERE id = ? AND loja_id = ?')
    .bind(id, lojaId)
    .first()
  return linha !== null
}

interface EventoParaCiclo {
  id: string
  animalId: string
  produtoId: string
  data: string
}

/**
 * Recalcula o ciclo do animal+produto após um evento. Sempre encerra os ciclos
 * abertos anteriores (uma nova compra/aplicação substitui a anterior) e, quando
 * as regras permitem, cria um novo ciclo.
 */
export async function aplicarCicloDoEvento(c: Context<AppEnv>, evento: EventoParaCiclo): Promise<void> {
  const lojaId = c.get('loja').id
  const antecedencia = c.get('loja').antecedenciaDias

  const produto = await carregarProduto(c.env.DB, lojaId, evento.produtoId)
  if (!produto) throw naoEncontrado('Produto não encontrado.')

  const { results: usos } = await c.env.DB.prepare(
    `SELECT data FROM eventos
      WHERE loja_id = ? AND animal_id = ? AND produto_id = ? AND natureza <> ?
        AND id NOT IN (SELECT evento_origem_id FROM eventos WHERE evento_origem_id IS NOT NULL)
      ORDER BY data, criado_em`
  )
    .bind(lojaId, evento.animalId, evento.produtoId, NATUREZAS_EVENTO.ESTORNO)
    .all<{ data: string }>()

  const agora = agoraIso()
  await c.env.DB.prepare(
    `UPDATE ciclos SET status = 'encerrado', encerrado_em = ?
      WHERE loja_id = ? AND animal_id = ? AND produto_id = ? AND status = 'aberto'`
  )
    .bind(agora, lojaId, evento.animalId, evento.produtoId)
    .run()

  const duracao = calcularDuracaoDias(
    produto.tipo,
    produto.duracaoDias,
    usos.map((uso) => uso.data)
  )
  if (duracao === null) return

  const vencimento = calcularVencimento(evento.data, duracao)
  const dataContato = calcularDataContato(vencimento, antecedencia, evento.data)

  await c.env.DB.prepare(
    `INSERT INTO ciclos
       (id, loja_id, animal_id, produto_id, evento_origem_id, data_compra,
        duracao_dias, vencimento, data_contato, status, encerrado_em, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'aberto', NULL, ?)`
  )
    .bind(
      crypto.randomUUID(),
      lojaId,
      evento.animalId,
      evento.produtoId,
      evento.id,
      evento.data,
      duracao,
      vencimento,
      dataContato,
      agora
    )
    .run()
}

/** Marca os contatos recentes do mesmo animal+produto como "voltou a comprar". */
export async function marcarVoltouAComprar(
  c: Context<AppEnv>,
  animalId: string,
  produtoId: string,
  data: string
): Promise<void> {
  await c.env.DB.prepare(
    `UPDATE contatos SET voltou_a_comprar = 1
      WHERE loja_id = ? AND animal_id = ? AND produto_id = ?
        AND voltou_a_comprar = 0 AND data_contato <= ? AND data_contato >= ?`
  )
    .bind(
      c.get('loja').id,
      animalId,
      produtoId,
      data,
      somarDias(data, -JANELA_VOLTOU_COMPRAR_DIAS)
    )
    .run()
}

interface InserirEvento {
  id: string
  lojaId: string
  animalId: string
  produtoId: string
  tipo: string
  natureza: string
  data: string
  quantidade?: number | null
  valorCentavos?: number | null
  observacoes?: string | null
  idempotencyKey?: string | null
  eventoOrigemId?: string | null
  criadoPor: string
}

export async function inserirEvento(db: D1Database, dados: InserirEvento): Promise<void> {
  await db
    .prepare(
      `INSERT INTO eventos
         (id, loja_id, animal_id, produto_id, tipo, data, quantidade, valor_centavos,
          observacoes, idempotency_key, evento_origem_id, natureza, criado_por, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      dados.id,
      dados.lojaId,
      dados.animalId,
      dados.produtoId,
      dados.tipo,
      dados.data,
      dados.quantidade ?? null,
      dados.valorCentavos ?? null,
      dados.observacoes ?? null,
      dados.idempotencyKey ?? null,
      dados.eventoOrigemId ?? null,
      dados.natureza,
      dados.criadoPor,
      agoraIso()
    )
    .run()
}

/**
 * POST /eventos — registra uma compra ou aplicação. Exige o cabeçalho
 * `Idempotency-Key`: reenvios com a mesma chave não geram dois eventos.
 */
eventosRoutes.post('/', async (c) => {
  const chave = c.req.header('Idempotency-Key')?.trim()
  if (!chave) {
    throw validacao({ campos: { 'Idempotency-Key': 'Cabeçalho Idempotency-Key é obrigatório.' } })
  }

  const dados = validar(CriarEventoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const anterior = await c.env.DB.prepare(
    'SELECT resposta_status, resposta_corpo FROM idempotencia WHERE loja_id = ? AND chave = ?'
  )
    .bind(lojaId, chave)
    .first<{ resposta_status: number | null; resposta_corpo: string | null }>()
  if (anterior?.resposta_status && anterior.resposta_corpo) {
    return c.json(
      JSON.parse(anterior.resposta_corpo) as Evento,
      anterior.resposta_status as ContentfulStatusCode
    )
  }

  if (!(await carregarProduto(c.env.DB, lojaId, dados.produtoId))) {
    throw validacao({ campos: { produtoId: 'Produto não encontrado nesta loja.' } })
  }
  if (!(await animalPertenceALoja(c.env.DB, lojaId, dados.animalId))) {
    throw validacao({ campos: { animalId: 'Animal não encontrado nesta loja.' } })
  }

  const id = crypto.randomUUID()
  try {
    await inserirEvento(c.env.DB, {
      id,
      lojaId,
      animalId: dados.animalId,
      produtoId: dados.produtoId,
      tipo: dados.tipo,
      natureza: NATUREZAS_EVENTO.NORMAL,
      data: dados.data,
      quantidade: dados.quantidade,
      valorCentavos: dados.valorCentavos,
      observacoes: dados.observacoes,
      idempotencyKey: chave,
      criadoPor: c.get('usuario').id
    })
  } catch (erro) {
    // Corrida de reenvio: a chave já consta; devolve o evento já gravado.
    const existente = await c.env.DB.prepare(
      `SELECT ${COLUNAS_EVENTO} FROM eventos WHERE loja_id = ? AND idempotency_key = ?`
    )
      .bind(lojaId, chave)
      .first<LinhaEvento>()
    if (existente) return c.json<Evento>(mapearEvento(existente), 201)
    throw erro
  }

  await aplicarCicloDoEvento(c, {
    id,
    animalId: dados.animalId,
    produtoId: dados.produtoId,
    data: dados.data
  })
  if (dados.tipo === TIPOS_EVENTO.COMPRA) {
    await marcarVoltouAComprar(c, dados.animalId, dados.produtoId, dados.data)
  }

  const evento: Evento = {
    id,
    lojaId,
    animalId: dados.animalId,
    produtoId: dados.produtoId,
    tipo: dados.tipo,
    natureza: NATUREZAS_EVENTO.NORMAL,
    data: dados.data
  }
  if (dados.quantidade !== undefined) evento.quantidade = dados.quantidade
  if (dados.valorCentavos !== undefined) evento.valorCentavos = dados.valorCentavos
  if (dados.observacoes) evento.observacoes = dados.observacoes

  await c.env.DB.prepare(
    `INSERT INTO idempotencia
       (id, loja_id, chave, rota, requisicao_hash, resposta_status, resposta_corpo, criado_em)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`
  )
    .bind(crypto.randomUUID(), lojaId, chave, 'POST /eventos', 201, JSON.stringify(evento), agoraIso())
    .run()

  return c.json<Evento>(evento, 201)
})

/** POST /eventos/correcao — registra um evento corrigido, referenciando o original. */
eventosRoutes.post('/correcao', async (c) => {
  const dados = validar(CorrigirEventoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const origem = await carregarEvento(c.env.DB, lojaId, dados.eventoOrigemId)
  if (!origem) throw naoEncontrado('Evento de origem não encontrado.')
  if (!(await carregarProduto(c.env.DB, lojaId, dados.produtoId))) {
    throw validacao({ campos: { produtoId: 'Produto não encontrado nesta loja.' } })
  }
  if (!(await animalPertenceALoja(c.env.DB, lojaId, dados.animalId))) {
    throw validacao({ campos: { animalId: 'Animal não encontrado nesta loja.' } })
  }

  const id = crypto.randomUUID()
  await inserirEvento(c.env.DB, {
    id,
    lojaId,
    animalId: dados.animalId,
    produtoId: dados.produtoId,
    tipo: dados.tipo,
    natureza: NATUREZAS_EVENTO.CORRECAO,
    data: dados.data,
    quantidade: dados.quantidade,
    valorCentavos: dados.valorCentavos,
    observacoes: dados.observacoes,
    eventoOrigemId: dados.eventoOrigemId,
    criadoPor: c.get('usuario').id
  })

  await aplicarCicloDoEvento(c, {
    id,
    animalId: dados.animalId,
    produtoId: dados.produtoId,
    data: dados.data
  })

  const evento: Evento = {
    id,
    lojaId,
    animalId: dados.animalId,
    produtoId: dados.produtoId,
    tipo: dados.tipo,
    natureza: NATUREZAS_EVENTO.CORRECAO,
    data: dados.data,
    eventoOrigemId: dados.eventoOrigemId
  }
  if (dados.quantidade !== undefined) evento.quantidade = dados.quantidade
  if (dados.valorCentavos !== undefined) evento.valorCentavos = dados.valorCentavos
  if (dados.observacoes) evento.observacoes = dados.observacoes

  return c.json<Evento>(evento, 201)
})

/** POST /eventos/estorno — anula um evento. Encerra o ciclo que ele abriu. */
eventosRoutes.post('/estorno', async (c) => {
  const dados = validar(EstornarEventoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const origem = await carregarEvento(c.env.DB, lojaId, dados.eventoOrigemId)
  if (!origem) throw naoEncontrado('Evento de origem não encontrado.')

  const id = crypto.randomUUID()
  await inserirEvento(c.env.DB, {
    id,
    lojaId,
    animalId: origem.animal_id,
    produtoId: origem.produto_id,
    tipo: origem.tipo,
    natureza: NATUREZAS_EVENTO.ESTORNO,
    data: origem.data,
    quantidade: origem.quantidade,
    valorCentavos: origem.valor_centavos,
    observacoes: dados.motivo ?? null,
    eventoOrigemId: origem.id,
    criadoPor: c.get('usuario').id
  })

  await c.env.DB.prepare(
    `UPDATE ciclos SET status = 'encerrado', encerrado_em = ?
      WHERE loja_id = ? AND evento_origem_id = ? AND status = 'aberto'`
  )
    .bind(agoraIso(), lojaId, origem.id)
    .run()

  // A compra válida mais recente volta a mandar no próximo aviso.
  const anterior = await c.env.DB.prepare(
    `SELECT id, data FROM eventos
      WHERE loja_id = ? AND animal_id = ? AND produto_id = ? AND natureza <> ?
        AND id NOT IN (SELECT evento_origem_id FROM eventos WHERE evento_origem_id IS NOT NULL)
      ORDER BY data DESC, criado_em DESC LIMIT 1`
  )
    .bind(lojaId, origem.animal_id, origem.produto_id, NATUREZAS_EVENTO.ESTORNO)
    .first<{ id: string; data: string }>()
  if (anterior) {
    await aplicarCicloDoEvento(c, {
      ...anterior,
      animalId: origem.animal_id,
      produtoId: origem.produto_id
    })
  }

  const evento: Evento = {
    id,
    lojaId,
    animalId: origem.animal_id,
    produtoId: origem.produto_id,
    tipo: origem.tipo as Evento['tipo'],
    natureza: NATUREZAS_EVENTO.ESTORNO,
    data: origem.data,
    eventoOrigemId: origem.id
  }
  if (origem.quantidade !== null) evento.quantidade = origem.quantidade
  if (origem.valor_centavos !== null) evento.valorCentavos = origem.valor_centavos
  if (dados.motivo) evento.observacoes = dados.motivo

  return c.json<Evento>(evento, 201)
})
