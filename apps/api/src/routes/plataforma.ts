import { Hono, type Context } from 'hono'
import {
  BloquearLojaSchema,
  STATUS_LOJA,
  type ListaLojasPlataforma,
  type LojaPlataforma,
  type Mensagem,
  type StatusAssinatura,
  type StatusLoja
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { registrarAuditoria } from '../lib/auditoria'
import { exigirAdminPlataforma } from '../middlewares/autenticacao'

/** Painel do administrador da plataforma (Onda 4 / B13 + F14). */
export const plataformaRoutes = new Hono<AppEnv>()

/** Todas as rotas exigem uma sessão de administrador da plataforma. */
plataformaRoutes.use('*', exigirAdminPlataforma)

/** Linha crua da listagem de lojas (inclui o status da assinatura mais recente). */
interface LinhaLojaPlataforma {
  id: string
  nome: string
  status: string
  assinatura: string | null
  criado_em: string
}

function mapearLojaPlataforma(linha: LinhaLojaPlataforma): LojaPlataforma {
  return {
    id: linha.id,
    nome: linha.nome,
    status: linha.status as StatusLoja,
    assinatura: (linha.assinatura as StatusAssinatura | null) ?? null,
    criadoEm: linha.criado_em
  }
}

/** Carrega a loja pelo id; 404 quando não existir. */
async function carregarLoja(
  db: AppEnv['Bindings']['DB'],
  lojaId: string
): Promise<{ id: string; nome: string; status: string }> {
  const linha = await db
    .prepare('SELECT id, nome, status FROM lojas WHERE id = ?')
    .bind(lojaId)
    .first<{ id: string; nome: string; status: string }>()
  if (!linha) throw naoEncontrado('Loja não encontrada.')
  return linha
}

/** Aplica um novo status à loja e registra a auditoria com o motivo informado. */
async function alterarStatus(
  c: Context<AppEnv>,
  lojaId: string,
  status: StatusLoja,
  acao: string,
  motivo?: string
): Promise<Mensagem> {
  await c.env.DB.prepare('UPDATE lojas SET status = ?, atualizado_em = ? WHERE id = ?')
    .bind(status, agoraIso(), lojaId)
    .run()

  const detalhes: Record<string, unknown> = { status }
  if (motivo) detalhes.motivo = motivo

  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    acao,
    entidade: 'loja',
    entidadeId: lojaId,
    detalhes
  })

  return { mensagem: status === STATUS_LOJA.ATIVA ? 'Loja reativada.' : 'Loja bloqueada.' }
}

/**
 * GET /plataforma/lojas — lista todas as lojas com o status da assinatura mais
 * recente de cada uma (nulo quando a loja ainda não tem assinatura).
 */
plataformaRoutes.get('/lojas', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT l.id, l.nome, l.status, l.criado_em,
            (SELECT a.status FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS assinatura
       FROM lojas l
      ORDER BY l.criado_em DESC`
  ).all<LinhaLojaPlataforma>()

  return c.json<ListaLojasPlataforma>({ lojas: (results ?? []).map(mapearLojaPlataforma) })
})

/** POST /plataforma/lojas/:id/bloquear — bloqueia a loja manualmente. */
plataformaRoutes.post('/lojas/:id/bloquear', async (c) => {
  const { motivo } = validar(BloquearLojaSchema, await corpoJson(c))
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  return c.json<Mensagem>(
    await alterarStatus(c, loja.id, STATUS_LOJA.BLOQUEADA, 'bloquear_loja', motivo)
  )
})

/** POST /plataforma/lojas/:id/desbloquear — reativa a loja. */
plataformaRoutes.post('/lojas/:id/desbloquear', async (c) => {
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  return c.json<Mensagem>(
    await alterarStatus(c, loja.id, STATUS_LOJA.ATIVA, 'desbloquear_loja')
  )
})
