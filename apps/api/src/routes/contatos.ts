import { Hono } from 'hono'
import {
  GerarLinkWhatsappSchema,
  LIMITE_TENTATIVAS,
  ListarContatosSchema,
  RegistrarContatoSchema,
  RESULTADOS_CONTATO,
  NATUREZAS_EVENTO,
  TIPOS_EVENTO,
  montarLinkWhatsapp,
  type Contato,
  type RespostaLinkWhatsapp
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError, naoEncontrado } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { hojeSaoPaulo, somarDias } from '../lib/datas'
import { COLUNAS_CICLO, COLUNAS_CONTATO, mapearContato, type LinhaCiclo, type LinhaContato } from '../lib/banco'
import { exigirSessao } from '../middlewares/autenticacao'

import { aplicarCicloDoEvento, inserirEvento, marcarVoltouAComprar } from './eventos'

export const contatosRoutes = new Hono<AppEnv>()

contatosRoutes.use('*', exigirSessao)

/** POST /contatos/whatsapp — monta o link wa.me para revisão antes do envio. */
contatosRoutes.post('/whatsapp', async (c) => {
  const { telefone, mensagem } = validar(GerarLinkWhatsappSchema, await corpoJson(c))
  return c.json<RespostaLinkWhatsapp>({ link: montarLinkWhatsapp(telefone, mensagem) })
})

/** GET /contatos?cicloId= — histórico de contatos de um ciclo da loja. */
contatosRoutes.get('/', async (c) => {
  const { cicloId } = validar(ListarContatosSchema, c.req.query())
  const lojaId = c.get('loja').id

  const ciclo = await c.env.DB.prepare('SELECT id FROM ciclos WHERE id = ? AND loja_id = ?')
    .bind(cicloId, lojaId)
    .first()
  if (!ciclo) throw naoEncontrado('Ciclo não encontrado.')

  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_CONTATO} FROM contatos WHERE ciclo_id = ? AND loja_id = ?
     ORDER BY criado_em DESC, tentativa DESC`
  )
    .bind(cicloId, lojaId)
    .all<LinhaContato>()
  return c.json<Contato[]>(results.map(mapearContato))
})

async function encerrarCiclo(db: D1Database, cicloId: string): Promise<void> {
  await db
    .prepare(`UPDATE ciclos SET status = 'encerrado', encerrado_em = ? WHERE id = ?`)
    .bind(agoraIso(), cicloId)
    .run()
}

/**
 * POST /contatos — registra o resultado de um contato.
 * - "adiado" empurra a data de contato do ciclo (+1, +3 ou +7 dias);
 * - "parar" encerra o ciclo e retira o tutor da fila;
 * - a partir de 3 tentativas "sem resposta" o ciclo sai da fila.
 */
contatosRoutes.post('/', async (c) => {
  const dados = validar(RegistrarContatoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const ciclo = await c.env.DB.prepare(
    `SELECT ${COLUNAS_CICLO} FROM ciclos WHERE id = ? AND loja_id = ?`
  )
    .bind(dados.cicloId, lojaId)
    .first<LinhaCiclo>()
  if (!ciclo) throw naoEncontrado('Ciclo não encontrado.')
  if (ciclo.status !== 'aberto') {
    throw new AppError('CICLO_ENCERRADO', 'Este ciclo já foi encerrado.', 409)
  }

  const animal = await c.env.DB.prepare('SELECT tutor_id FROM animais WHERE id = ? AND loja_id = ?')
    .bind(ciclo.animal_id, lojaId)
    .first<{ tutor_id: string }>()
  if (!animal) throw naoEncontrado('Animal do ciclo não encontrado.')

  const contagem = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM contatos WHERE ciclo_id = ?')
    .bind(ciclo.id)
    .first<{ total: number }>()
  const tentativa = (contagem?.total ?? 0) + 1

  const hoje = hojeSaoPaulo()
  const adiadoPara =
    dados.resultado === RESULTADOS_CONTATO.ADIADO ? somarDias(hoje, dados.adiadoDias ?? 0) : null

  const id = crypto.randomUUID()
  const agora = agoraIso()
  await c.env.DB.prepare(
    `INSERT INTO contatos
       (id, loja_id, ciclo_id, tutor_id, animal_id, produto_id, data_contato, mensagem,
        resultado, adiado_para, tentativa, voltou_a_comprar, criado_por, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
    .bind(
      id,
      lojaId,
      ciclo.id,
      animal.tutor_id,
      ciclo.animal_id,
      ciclo.produto_id,
      hoje,
      dados.mensagem ?? null,
      dados.resultado,
      adiadoPara,
      tentativa,
      c.get('usuario').id,
      agora
    )
    .run()

  if (dados.resultado === RESULTADOS_CONTATO.ADIADO && adiadoPara) {
    await c.env.DB.prepare('UPDATE ciclos SET data_contato = ? WHERE id = ?')
      .bind(adiadoPara, ciclo.id)
      .run()
  } else if (dados.resultado === RESULTADOS_CONTATO.PARAR) {
    await encerrarCiclo(c.env.DB, ciclo.id)
  } else if (dados.resultado === RESULTADOS_CONTATO.SEM_RESPOSTA) {
    const semResposta = await c.env.DB.prepare(
      `SELECT COUNT(*) AS total FROM contatos WHERE ciclo_id = ? AND resultado = ?`
    )
      .bind(ciclo.id, RESULTADOS_CONTATO.SEM_RESPOSTA)
      .first<{ total: number }>()
    if ((semResposta?.total ?? 0) >= LIMITE_TENTATIVAS) await encerrarCiclo(c.env.DB, ciclo.id)
  }

  // "Comprou" é uma compra de hoje: encerra o ciclo atual e agenda o próximo aviso.
  if (dados.resultado === RESULTADOS_CONTATO.COMPROU) {
    const origem = await c.env.DB.prepare(
      `SELECT e.tipo FROM ciclos c JOIN eventos e ON e.id = c.evento_origem_id
        WHERE c.id = ? AND c.loja_id = ?`
    )
      .bind(ciclo.id, lojaId)
      .first<{ tipo: string }>()
    const evento = {
      id, // mesmo id do contato: é o que permite desfazer
      animalId: ciclo.animal_id,
      produtoId: ciclo.produto_id,
      data: hoje
    }
    await inserirEvento(c.env.DB, {
      ...evento,
      lojaId,
      tipo: origem?.tipo ?? TIPOS_EVENTO.COMPRA,
      natureza: NATUREZAS_EVENTO.NORMAL,
      criadoPor: c.get('usuario').id
    })
    await aplicarCicloDoEvento(c, evento)
    await marcarVoltouAComprar(c, evento.animalId, evento.produtoId, hoje)
  }

  const contato: Contato = {
    id,
    cicloId: ciclo.id,
    tutorId: animal.tutor_id,
    animalId: ciclo.animal_id,
    produtoId: ciclo.produto_id,
    dataContato: hoje,
    resultado: dados.resultado,
    tentativa,
    voltouAComprar: dados.resultado === RESULTADOS_CONTATO.COMPROU
  }
  return c.json<Contato>(contato, 201)
})

/** POST /contatos/:id/desfazer — desfaz um "comprou" marcado por engano. */
contatosRoutes.post('/:id/desfazer', async (c) => {
  const id = c.req.param('id')
  const lojaId = c.get('loja').id
  const db = c.env.DB

  const contato = await db
    .prepare(
      `SELECT ciclo_id, animal_id, produto_id, data_contato FROM contatos
        WHERE id = ? AND loja_id = ? AND resultado = ?`
    )
    .bind(id, lojaId, RESULTADOS_CONTATO.COMPROU)
    .first<{ ciclo_id: string; animal_id: string; produto_id: string; data_contato: string }>()
  if (!contato) throw naoEncontrado('Não há compra para desfazer.')

  // Se outra compra veio depois, o ciclo aberto é dela: desfazer deixaria dois.
  const posterior = await db
    .prepare(
      `SELECT id FROM ciclos WHERE loja_id = ? AND animal_id = ? AND produto_id = ?
          AND status = 'aberto' AND evento_origem_id <> ?`
    )
    .bind(lojaId, contato.animal_id, contato.produto_id, id)
    .first()
  if (posterior) {
    throw new AppError('CICLO_ENCERRADO', 'Já existe uma compra mais nova deste produto.', 409)
  }

  // Eventos não são apagados: a compra ganha um estorno.
  await db
    .prepare(
      `INSERT INTO eventos (id, loja_id, animal_id, produto_id, tipo, data, natureza,
                            evento_origem_id, criado_por, criado_em)
       SELECT ?, loja_id, animal_id, produto_id, tipo, data, ?, id, ?, ?
         FROM eventos WHERE id = ? AND loja_id = ?`
    )
    .bind(crypto.randomUUID(), NATUREZAS_EVENTO.ESTORNO, c.get('usuario').id, agoraIso(), id, lojaId)
    .run()

  await db.batch([
    db
      .prepare(`UPDATE ciclos SET status = 'encerrado', encerrado_em = ? WHERE loja_id = ? AND evento_origem_id = ?`)
      .bind(agoraIso(), lojaId, id),
    db
      .prepare(`UPDATE ciclos SET status = 'aberto', encerrado_em = NULL WHERE id = ? AND loja_id = ?`)
      .bind(contato.ciclo_id, lojaId),
    db.prepare('DELETE FROM contatos WHERE id = ? AND loja_id = ?').bind(id, lojaId),
    // Contatos anteriores só contaram como retorno por causa desta compra.
    db
      .prepare(
        `UPDATE contatos SET voltou_a_comprar = 0
          WHERE loja_id = ? AND animal_id = ? AND produto_id = ? AND voltou_a_comprar = 1
            AND NOT EXISTS (
              SELECT 1 FROM eventos e
               WHERE e.loja_id = contatos.loja_id AND e.animal_id = contatos.animal_id
                 AND e.produto_id = contatos.produto_id AND e.natureza <> ?
                 AND e.data >= contatos.data_contato
                 AND e.id NOT IN (SELECT evento_origem_id FROM eventos WHERE evento_origem_id IS NOT NULL))`
      )
      .bind(lojaId, contato.animal_id, contato.produto_id, NATUREZAS_EVENTO.ESTORNO)
  ])

  return c.body(null, 204)
})
