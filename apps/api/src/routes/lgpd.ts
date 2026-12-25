import { Hono } from 'hono'
import {
  ExcluirDadosPessoaisSchema,
  ExportarLgpdSchema,
  PararContatoLgpdSchema,
  type Animal,
  type ExportacaoLgpd,
  type Mensagem
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import {
  COLUNAS_ANIMAL,
  COLUNAS_TUTOR,
  mapearAnimal,
  mapearTutor,
  type LinhaAnimal,
  type LinhaTutor
} from '../lib/banco'
import { registrarAuditoria } from '../lib/auditoria'
import { exigirSessao, exigirPerfil } from '../middlewares/autenticacao'

/** Direitos LGPD dos titulares (Onda 4 / B14). Dados pessoais só pelo dono. */
export const lgpdRoutes = new Hono<AppEnv>()

lgpdRoutes.use('*', exigirSessao, exigirPerfil('dono'))

/** Carrega o tutor do titular pela loja da sessão; 404 quando não existir. */
async function carregarTutor(
  db: AppEnv['Bindings']['DB'],
  tutorId: string,
  lojaId: string
): Promise<LinhaTutor> {
  const linha = await db
    .prepare(`SELECT ${COLUNAS_TUTOR} FROM tutores WHERE id = ? AND loja_id = ?`)
    .bind(tutorId, lojaId)
    .first<LinhaTutor>()
  if (!linha) throw naoEncontrado('Tutor não encontrado.')
  return linha
}

/** POST /lgpd/exportar — devolve os dados pessoais do titular (direito de acesso). */
lgpdRoutes.post('/exportar', async (c) => {
  const { tutorId } = validar(ExportarLgpdSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const linhaTutor = await carregarTutor(c.env.DB, tutorId, lojaId)

  const { results: animais } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_ANIMAL} FROM animais WHERE tutor_id = ? AND loja_id = ? ORDER BY nome`
  )
    .bind(tutorId, lojaId)
    .all<LinhaAnimal>()

  const exportacao: ExportacaoLgpd = {
    tutor: mapearTutor(linhaTutor),
    animais: animais.map(mapearAnimal) as Animal[],
    exportadoEm: agoraIso()
  }

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'exportar_dados_pessoais',
    entidade: 'tutor',
    entidadeId: tutorId,
    detalhes: { animais: animais.length }
  })

  return c.json<ExportacaoLgpd>(exportacao)
})

/** POST /lgpd/parar — interrompe o contato revogando o consentimento (oposição). */
lgpdRoutes.post('/parar', async (c) => {
  const { tutorId } = validar(PararContatoLgpdSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  await carregarTutor(c.env.DB, tutorId, lojaId)

  await c.env.DB.prepare(
    `UPDATE tutores
       SET consentimento = 0, consentimento_em = NULL, atualizado_em = ?
     WHERE id = ? AND loja_id = ?`
  )
    .bind(agoraIso(), tutorId, lojaId)
    .run()

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'parar_contato',
    entidade: 'tutor',
    entidadeId: tutorId
  })

  return c.json<Mensagem>({ mensagem: 'Contato interrompido: consentimento revogado.' })
})

/** POST /lgpd/excluir — anonimiza os dados pessoais do titular (eliminação). */
lgpdRoutes.post('/excluir', async (c) => {
  const { tutorId } = validar(ExcluirDadosPessoaisSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  await carregarTutor(c.env.DB, tutorId, lojaId)

  await c.env.DB.prepare(
    `UPDATE tutores
       SET nome = 'Titular removido', telefone = '+5500000000000', email = NULL,
           consentimento = 0, consentimento_em = NULL, ativo = 0, atualizado_em = ?
     WHERE id = ? AND loja_id = ?`
  )
    .bind(agoraIso(), tutorId, lojaId)
    .run()

  await c.env.DB.prepare(
    `UPDATE contatos SET mensagem = NULL WHERE loja_id = ? AND tutor_id = ?`
  )
    .bind(lojaId, tutorId)
    .run()

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'excluir_dados_pessoais',
    entidade: 'tutor',
    entidadeId: tutorId
  })

  return c.json<Mensagem>({ mensagem: 'Dados pessoais excluídos.' })
})
