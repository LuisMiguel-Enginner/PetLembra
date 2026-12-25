import { Hono } from 'hono'
import {
  ConsultarRelatorioSchema,
  PeriodoSchema,
  type RelatorioResumo
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { validar } from '../lib/validar'
import { hojeSaoPaulo, somarDias } from '../lib/datas'
import { exigirSessao } from '../middlewares/autenticacao'

/** Relatórios de resultados (Onda 4 / B12). */
export const relatoriosRoutes = new Hono<AppEnv>()

/** Toda rota exige sessão; o `loja_id` vem sempre dela. */
relatoriosRoutes.use('*', exigirSessao)

/** Janela padrão do relatório: últimos 30 dias, terminando hoje (inclusive). */
const DIAS_JANELA_PADRAO = 30

/**
 * GET /relatorios/resumo — resumo de resultados do período (padrão: últimos 30
 * dias). Sempre restrito à loja da sessão (`loja_id`). Devolve `avisados`,
 * `voltaram`, `taxa` (0 quando não houve avisos, nunca maior que 1) e o
 * `periodo` efetivamente usado. Funciona no estado "sem dados" (tudo zerado).
 */
relatoriosRoutes.get('/resumo', async (c) => {
  const consulta = validar(ConsultarRelatorioSchema, c.req.query())

  // Período efetivo: combina o que veio na query com o padrão (últimos 30 dias).
  const hoje = hojeSaoPaulo()
  const de = consulta.de ?? somarDias(consulta.ate ?? hoje, -(DIAS_JANELA_PADRAO - 1))
  const ate = consulta.ate ?? hoje
  // Reaproveita a regra compartilhada (de <= ate); período invertido vira 422.
  const periodo = validar(PeriodoSchema, { de, ate })

  const lojaId = c.get('loja').id

  // Avisados: contatos com data dentro do período (a loja avisou o cliente).
  const linhaAvisados = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM contatos
      WHERE loja_id = ? AND data_contato >= ? AND data_contato <= ?`
  )
    .bind(lojaId, periodo.de, periodo.ate)
    .first<{ total: number }>()

  // Voltaram: o retorno é atribuído ao contato MAIS RECENTE do par
  // (animal_id, produto_id). Entre os contatos do período com
  // `voltou_a_comprar = 1`, só conta aquele que não possui outro contato de
  // retorno mais recente para o mesmo animal+produto (desempate por id para
  // manter a regra determinística quando as datas coincidem); os contatos
  // anteriores do mesmo par não entram na contagem.
  const linhaVoltaram = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM contatos c
      WHERE c.loja_id = ? AND c.data_contato >= ? AND c.data_contato <= ?
        AND c.voltou_a_comprar = 1
        AND NOT EXISTS (
          SELECT 1 FROM contatos mais_recente
           WHERE mais_recente.loja_id = c.loja_id
             AND mais_recente.animal_id = c.animal_id
             AND mais_recente.produto_id = c.produto_id
             AND mais_recente.voltou_a_comprar = 1
             AND (mais_recente.data_contato > c.data_contato
                  OR (mais_recente.data_contato = c.data_contato AND mais_recente.id > c.id))
        )`
  )
    .bind(lojaId, periodo.de, periodo.ate)
    .first<{ total: number }>()

  const avisados = linhaAvisados?.total ?? 0
  const voltaram = linhaVoltaram?.total ?? 0
  const taxa = avisados === 0 ? 0 : Math.min(1, voltaram / avisados)

  const resumo: RelatorioResumo = {
    avisados,
    voltaram,
    taxa,
    periodo: { de: periodo.de, ate: periodo.ate }
  }
  return c.json<RelatorioResumo>(resumo, 200)
})
