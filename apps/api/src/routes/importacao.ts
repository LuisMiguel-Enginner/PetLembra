import { Hono, type Context } from 'hono'
import {
  ConfirmarImportacaoSchema,
  ImportarCsvSchema,
  LinhaCsvSchema,
  NATUREZAS_EVENTO,
  TIPOS_EVENTO,
  type ErroLinha,
  type LinhaCsv,
  type PreviaImportacao,
  type ResultadoImportacao
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { validacao } from '../lib/errors'
import { registrarAuditoria } from '../lib/auditoria'
import { lerCsv } from '../lib/csv'
import { aplicarCicloDoEvento, inserirEvento, marcarVoltouAComprar } from './eventos'
import { exigirSessao } from '../middlewares/autenticacao'

/** Importação de histórico de compras via CSV (Onda 4 / B11). */
export const importacaoRoutes = new Hono<AppEnv>()

importacaoRoutes.use('*', exigirSessao)

/** Duração padrão (dias) atribuída a um produto criado quando a linha não a informa. */
const DURACAO_PADRAO_DIAS = 30

/** Converte `DD/MM/AAAA` para `AAAA-MM-DD`; demais valores passam intactos. */
function normalizarData(valor: string): string {
  const comBarras = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor.trim())
  if (comBarras) {
    return `${comBarras[3] ?? ''}-${comBarras[2] ?? ''}-${comBarras[1] ?? ''}`
  }
  return valor.trim()
}

/**
 * Monta o objeto que será validado por `LinhaCsvSchema`, aplicando as
 * normalizações de entrada: data `DD/MM/AAAA` → `AAAA-MM-DD`, `duracaoDias`
 * vazio vira ausente e `tipo` é rebaixado para minúsculas.
 */
function normalizarLinha(valores: Record<string, string>): Record<string, unknown> {
  const linha: Record<string, unknown> = {
    tutor: valores['tutor'] ?? '',
    telefone: valores['telefone'] ?? '',
    animal: valores['animal'] ?? '',
    produto: valores['produto'] ?? '',
    tipo: (valores['tipo'] ?? '').trim().toLowerCase(),
    dataCompra: normalizarData(valores['dataCompra'] ?? '')
  }

  const duracaoBruta = (valores['duracaoDias'] ?? '').trim()
  if (duracaoBruta !== '') linha['duracaoDias'] = Number(duracaoBruta)

  return linha
}

/** POST /importacao/previa — analisa o CSV e devolve linhas válidas e erros por linha. */
importacaoRoutes.post('/previa', async (c) => {
  const { csv } = validar(ImportarCsvSchema, await corpoJson(c))

  let lido: ReturnType<typeof lerCsv>
  try {
    lido = lerCsv(csv)
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : 'CSV inválido.'
    throw validacao({ campos: { csv: mensagem } })
  }

  const linhasValidas: LinhaCsv[] = []
  const erros: ErroLinha[] = []

  for (const linha of lido.linhas) {
    const resultado = LinhaCsvSchema.safeParse(normalizarLinha(linha.valores))
    if (resultado.success) {
      linhasValidas.push(resultado.data)
      continue
    }
    const problema = resultado.error.issues[0]
    const erro: ErroLinha = {
      linha: linha.numero,
      mensagem: problema?.message ?? 'Linha inválida.'
    }
    const campo = problema?.path.join('.')
    if (campo) erro.campo = campo
    erros.push(erro)
  }

  const previa: PreviaImportacao = {
    totalLinhas: lido.linhas.length,
    linhasValidas,
    erros
  }
  return c.json<PreviaImportacao>(previa)
})

/** Procura (ou cria) o tutor pelo telefone normalizado dentro da loja. */
async function obterTutorId(
  c: Context<AppEnv>,
  lojaId: string,
  linha: LinhaCsv,
  agora: string
): Promise<{ id: string; criado: boolean }> {
  const existente = await c.env.DB.prepare(
    'SELECT id FROM tutores WHERE loja_id = ? AND telefone = ?'
  )
    .bind(lojaId, linha.telefone)
    .first<{ id: string }>()
  if (existente) return { id: existente.id, criado: false }

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO tutores
       (id, loja_id, nome, telefone, email, consentimento, consentimento_em, observacoes, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, NULL, 0, NULL, NULL, 1, ?, ?)`
  )
    .bind(id, lojaId, linha.tutor, linha.telefone, agora, agora)
    .run()
  return { id, criado: true }
}

/** Procura (ou cria) o animal do tutor pelo nome dentro da loja. */
async function obterAnimalId(
  c: Context<AppEnv>,
  lojaId: string,
  tutorId: string,
  nome: string,
  agora: string
): Promise<{ id: string; criado: boolean }> {
  const existente = await c.env.DB.prepare(
    'SELECT id FROM animais WHERE loja_id = ? AND tutor_id = ? AND nome = ?'
  )
    .bind(lojaId, tutorId, nome)
    .first<{ id: string }>()
  if (existente) return { id: existente.id, criado: false }

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO animais
       (id, loja_id, tutor_id, nome, especie, raca, porte, nascimento, sexo, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, 1, ?, ?)`
  )
    .bind(id, lojaId, tutorId, nome, agora, agora)
    .run()
  return { id, criado: true }
}

/** Procura (ou cria) o produto pelo nome dentro da loja. */
async function obterProdutoId(
  c: Context<AppEnv>,
  lojaId: string,
  linha: LinhaCsv,
  agora: string
): Promise<{ id: string; criado: boolean }> {
  const existente = await c.env.DB.prepare('SELECT id FROM produtos WHERE loja_id = ? AND nome = ?')
    .bind(lojaId, linha.produto)
    .first<{ id: string }>()
  if (existente) return { id: existente.id, criado: false }

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO produtos (id, loja_id, nome, tipo, duracao_dias, ativo, criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(id, lojaId, linha.produto, linha.tipo, linha.duracaoDias ?? DURACAO_PADRAO_DIAS, agora, agora)
    .run()
  return { id, criado: true }
}

/**
 * POST /importacao/confirmar — importa as linhas já validadas. Reaproveita
 * tutores/animais/produtos existentes e ignora compras idênticas já gravadas,
 * de modo que reimportar o mesmo CSV não duplica nada.
 */
importacaoRoutes.post('/confirmar', async (c) => {
  const { linhas } = validar(ConfirmarImportacaoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id
  const usuarioId = c.get('usuario').id
  const agora = agoraIso()

  const resultado: ResultadoImportacao = {
    tutoresCriados: 0,
    animaisCriados: 0,
    produtosCriados: 0,
    comprasImportadas: 0,
    comprasIgnoradas: 0
  }

  for (const linha of linhas) {
    const tutor = await obterTutorId(c, lojaId, linha, agora)
    if (tutor.criado) resultado.tutoresCriados += 1

    const animal = await obterAnimalId(c, lojaId, tutor.id, linha.animal, agora)
    if (animal.criado) resultado.animaisCriados += 1

    const produto = await obterProdutoId(c, lojaId, linha, agora)
    if (produto.criado) resultado.produtosCriados += 1

    const compraExistente = await c.env.DB.prepare(
      `SELECT id FROM eventos
        WHERE loja_id = ? AND animal_id = ? AND produto_id = ? AND data = ? AND tipo = ? AND natureza = ?`
    )
      .bind(
        lojaId,
        animal.id,
        produto.id,
        linha.dataCompra,
        TIPOS_EVENTO.COMPRA,
        NATUREZAS_EVENTO.NORMAL
      )
      .first<{ id: string }>()
    if (compraExistente) {
      resultado.comprasIgnoradas += 1
      continue
    }

    const eventoId = crypto.randomUUID()
    await inserirEvento(c.env.DB, {
      id: eventoId,
      lojaId,
      animalId: animal.id,
      produtoId: produto.id,
      tipo: TIPOS_EVENTO.COMPRA,
      natureza: NATUREZAS_EVENTO.NORMAL,
      data: linha.dataCompra,
      criadoPor: usuarioId
    })
    resultado.comprasImportadas += 1

    await aplicarCicloDoEvento(c, {
      id: eventoId,
      animalId: animal.id,
      produtoId: produto.id,
      data: linha.dataCompra
    })
    await marcarVoltouAComprar(c, animal.id, produto.id, linha.dataCompra)
  }

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId,
    acao: 'importacao_csv',
    entidade: 'importacao',
    detalhes: {
      comprasImportadas: resultado.comprasImportadas,
      comprasIgnoradas: resultado.comprasIgnoradas
    }
  })

  return c.json<ResultadoImportacao>(resultado)
})
