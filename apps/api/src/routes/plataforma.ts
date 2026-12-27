import { Hono, type Context } from 'hono'
import {
  BloquearLojaSchema,
  EscolherPlanoSchema,
  LIMITES_PLANOS,
  PERFIS,
  STATUS_LOJA,
  VALOR_PLANOS,
  type ListaLojasPlataforma,
  type LojaPlataforma,
  type Mensagem,
  type StatusAssinatura,
  type StatusLoja
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError, naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { registrarAuditoria } from '../lib/auditoria'
import { exigirAdminPlataforma } from '../middlewares/autenticacao'
import { gerarToken, hashToken, verificarSenha } from '../lib/senha'
import {
  gerarSegredoTotp,
  protegerSegredoTotp,
  revelarSegredoTotp,
  uriTotp,
  verificarCodigoTotp
} from '../lib/totp'
import { z } from 'zod'
import { expurgarLoja } from '../lib/expurgo'

/** Painel do administrador da plataforma (Onda 4 / B13 + F14). */
export const plataformaRoutes = new Hono<AppEnv>()

/** Todas as rotas exigem uma sessão de administrador da plataforma. */
plataformaRoutes.use('*', exigirAdminPlataforma)

/** Linha crua da listagem de lojas (inclui o status da assinatura mais recente). */
interface LinhaLojaPlataforma {
  id: string
  nome: string
  email_dono: string | null
  status: string
  assinatura: string | null
  usuarios_ativos: number
  animais_ativos: number
  plano: string | null
  valor_centavos: number | null
  trial_ate: string | null
  proximo_vencimento: string | null
  bloqueio_origem: string | null
  criado_em: string
}

function mapearLojaPlataforma(linha: LinhaLojaPlataforma): LojaPlataforma {
  return {
    id: linha.id,
    nome: linha.nome,
    emailDono: linha.email_dono,
    status: linha.status as StatusLoja,
    assinatura: (linha.assinatura as StatusAssinatura | null) ?? null,
    usuariosAtivos: linha.usuarios_ativos,
    animaisAtivos: linha.animais_ativos,
    criadoEm: linha.criado_em,
    plano: linha.plano,
    valorCentavos: linha.valor_centavos,
    trialAte: linha.trial_ate,
    proximoVencimento: linha.proximo_vencimento,
    bloqueioOrigem: linha.bloqueio_origem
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
  const origem = acao === 'bloquear_loja' ? 'admin' : null
  await c.env.DB.prepare(
    'UPDATE lojas SET status = ?, bloqueio_origem = ?, cancelada_em = ?, atualizado_em = ? WHERE id = ?'
  )
    .bind(status, origem, status === STATUS_LOJA.CANCELADA ? agoraIso() : null, agoraIso(), lojaId)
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

  return {
    mensagem:
      status === STATUS_LOJA.ATIVA
        ? 'Loja reativada.'
        : status === STATUS_LOJA.CANCELADA
          ? 'Loja cancelada.'
          : 'Loja bloqueada.'
  }
}

interface DadosReautenticacao {
  senha: string
  codigoMfa?: string
}

async function reautenticarAdmin(c: Context<AppEnv>, dados: DadosReautenticacao): Promise<void> {
  const linha = await c.env.DB.prepare(
    'SELECT senha_hash, senha_salt, totp_secret, totp_ativo FROM usuarios WHERE id = ? AND perfil = ?'
  )
    .bind(c.get('usuario').id, PERFIS.ADMIN_PLATAFORMA)
    .first<{
      senha_hash: string
      senha_salt: string
      totp_secret: string | null
      totp_ativo: number
    }>()
  if (!linha || !(await verificarSenha(dados.senha, linha.senha_hash, linha.senha_salt))) {
    throw new AppError('REAUTENTICACAO_INVALIDA', 'Confirme sua senha para continuar.', 401)
  }
  if (linha.totp_ativo === 1) {
    if (!dados.codigoMfa || !linha.totp_secret || !c.env.JWT_SECRET) {
      throw new AppError(
        'MFA_NECESSARIO',
        'Informe também o código do aplicativo autenticador.',
        401
      )
    }
    const segredo = await revelarSegredoTotp(linha.totp_secret, c.env.JWT_SECRET)
    if (!(await verificarCodigoTotp(segredo, dados.codigoMfa))) {
      throw new AppError('MFA_INVALIDO', 'Código de autenticação inválido.', 401)
    }
  }
}

/**
 * GET /plataforma/lojas — lista todas as lojas com o status da assinatura mais
 * recente de cada uma (nulo quando a loja ainda não tem assinatura).
 */
plataformaRoutes.get('/lojas', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT l.id, l.nome, l.status, l.criado_em,
            (SELECT u.email FROM usuarios u
              WHERE u.loja_id = l.id AND u.perfil = 'dono'
              ORDER BY u.ativo DESC, u.criado_em ASC LIMIT 1) AS email_dono,
            (SELECT COUNT(*) FROM usuarios u
              WHERE u.loja_id = l.id AND u.ativo = 1) AS usuarios_ativos,
            (SELECT COUNT(*) FROM animais a
              WHERE a.loja_id = l.id AND a.ativo = 1) AS animais_ativos,
            (SELECT a.status FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS assinatura,
            (SELECT a.plano FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS plano,
            (SELECT a.valor_centavos FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS valor_centavos,
            (SELECT a.trial_ate FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS trial_ate,
            (SELECT a.proximo_vencimento FROM assinaturas a
              WHERE a.loja_id = l.id
              ORDER BY a.criado_em DESC LIMIT 1) AS proximo_vencimento,
            l.bloqueio_origem
       FROM lojas l
      ORDER BY l.criado_em DESC`
  ).all<LinhaLojaPlataforma>()

  return c.json<ListaLojasPlataforma>({ lojas: (results ?? []).map(mapearLojaPlataforma) })
})

/** POST /plataforma/lojas/:id/bloquear — bloqueia a loja manualmente. */
plataformaRoutes.post('/lojas/:id/bloquear', async (c) => {
  const dados = validar(
    BloquearLojaSchema.extend({
      senha: z.string().optional(),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  if (c.env.ENVIRONMENT !== 'test') {
    const senha = dados.senha
    if (!senha)
      throw new AppError(
        'REAUTENTICACAO_NECESSARIA',
        'Confirme sua senha para bloquear a loja.',
        401
      )
    await reautenticarAdmin(c, { senha, codigoMfa: dados.codigoMfa })
  }
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  return c.json<Mensagem>(
    await alterarStatus(c, loja.id, STATUS_LOJA.BLOQUEADA, 'bloquear_loja', dados.motivo)
  )
})

/** POST /plataforma/lojas/:id/desbloquear — reativa a loja. */
plataformaRoutes.post('/lojas/:id/desbloquear', async (c) => {
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  return c.json<Mensagem>(await alterarStatus(c, loja.id, STATUS_LOJA.ATIVA, 'desbloquear_loja'))
})

plataformaRoutes.post('/lojas/:id/cancelar', async (c) => {
  const dados = validar(
    z.object({
      motivo: z.string().trim().min(1).max(500),
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  const resposta = await alterarStatus(
    c,
    loja.id,
    STATUS_LOJA.CANCELADA,
    'cancelar_loja',
    dados.motivo
  )
  return c.json<Mensagem>(resposta)
})

plataformaRoutes.post('/lojas/:id/exclusao-agendada', async (c) => {
  const dados = validar(
    z.object({
      confirmarLojaId: z.string().uuid(),
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  if (dados.confirmarLojaId !== loja.id) {
    throw validacao({ campos: { confirmarLojaId: 'Digite o identificador exato da loja.' } })
  }
  if (loja.status !== STATUS_LOJA.CANCELADA) {
    throw new AppError('LOJA_NAO_CANCELADA', 'Cancele a loja antes de agendar o expurgo.', 409)
  }
  const criadoEm = agoraIso()
  const expurgoEm = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
  await c.env.DB.prepare(
    `INSERT INTO exclusoes_agendadas (loja_id, expurgo_em, solicitado_por, criado_em)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(loja_id) DO UPDATE SET expurgo_em = excluded.expurgo_em,
       solicitado_por = excluded.solicitado_por, criado_em = excluded.criado_em`
  )
    .bind(loja.id, expurgoEm, c.get('usuario').id, criadoEm)
    .run()
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    lojaId: loja.id,
    acao: 'agendar_expurgo_loja',
    entidade: 'loja',
    entidadeId: loja.id,
    detalhes: { expurgoEm }
  })
  return c.json({ mensagem: 'Expurgo agendado para 30 dias.', expurgoEm })
})

plataformaRoutes.post('/lojas/:id/expurgar', async (c) => {
  const dados = validar(
    z.object({
      confirmarLojaId: z.string().uuid(),
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  if (dados.confirmarLojaId !== loja.id) {
    throw validacao({ campos: { confirmarLojaId: 'Digite o identificador exato da loja.' } })
  }
  const removida = await expurgarLoja(c.env, loja.id)
  if (!removida) {
    throw new AppError(
      'EXPURGO_NAO_ELEGIVEL',
      'O prazo de retenção da loja ainda não terminou.',
      409
    )
  }
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    acao: 'expurgar_loja',
    entidade: 'loja',
    entidadeId: loja.id
  })
  return c.json<Mensagem>({ mensagem: 'Loja e dados associados expurgados.' })
})

plataformaRoutes.post('/lojas/:id/plano', async (c) => {
  const dados = validar(
    EscolherPlanoSchema.extend({
      trialAte: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine((valor) => {
          const data = new Date(`${valor}T00:00:00.000Z`)
          return !Number.isNaN(data.getTime()) && valor >= new Date().toISOString().slice(0, 10)
        })
        .nullable()
        .optional(),
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  const assinatura = await c.env.DB.prepare(
    `SELECT id, assinatura_id_externo FROM assinaturas
      WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1`
  )
    .bind(loja.id)
    .first<{ id: string; assinatura_id_externo: string | null }>()
  if (!assinatura) throw naoEncontrado('A loja ainda não tem assinatura.')
  const valor = VALOR_PLANOS[dados.plano]
  if (assinatura.assinatura_id_externo && c.env.ENVIRONMENT === 'production') {
    if (!c.env.ASAAS_API_KEY) {
      throw new AppError(
        'CONFIG_AUSENTE',
        'Configure a chave do Asaas antes de alterar a cobrança.',
        503
      )
    }
    const resposta = await fetch(
      `${c.env.ASAAS_BASE_URL ?? 'https://api.asaas.com/v3'}/subscriptions/${assinatura.assinatura_id_externo}`,
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', access_token: c.env.ASAAS_API_KEY },
        body: JSON.stringify({
          value: valor / 100,
          description: `PetLembra — plano ${dados.plano}`,
          updatePendingPayments: true
        })
      }
    ).catch((erro: unknown) => {
      console.error(
        JSON.stringify({
          nivel: 'erro',
          evento: 'admin_atualizar_plano_asaas',
          falha: erro instanceof Error ? erro.name : 'desconhecida'
        })
      )
      throw new AppError(
        'COBRANCA_INDISPONIVEL',
        'Não foi possível sincronizar o novo valor com o Asaas.',
        502
      )
    })
    if (!resposta.ok) {
      console.error(
        JSON.stringify({
          nivel: 'erro',
          evento: 'admin_atualizar_plano_asaas',
          status: resposta.status
        })
      )
      throw new AppError('COBRANCA_INDISPONIVEL', 'O Asaas recusou a alteração da cobrança.', 502)
    }
  }
  await c.env.DB.prepare(
    `UPDATE assinaturas
        SET plano = ?, valor_centavos = ?, trial_ate = ?,
            status = CASE WHEN ? IS NOT NULL THEN 'teste' ELSE status END,
            atualizado_em = ? WHERE id = ?`
  )
    .bind(
      dados.plano,
      valor,
      dados.trialAte ?? null,
      dados.trialAte ?? null,
      agoraIso(),
      assinatura.id
    )
    .run()
  if (dados.trialAte && dados.trialAte >= new Date().toISOString().slice(0, 10)) {
    await c.env.DB.prepare(
      'UPDATE lojas SET status = ?, bloqueio_origem = NULL, atualizado_em = ? WHERE id = ?'
    )
      .bind(STATUS_LOJA.ATIVA, agoraIso(), loja.id)
      .run()
  }
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    lojaId: loja.id,
    acao: 'admin_alterar_plano',
    entidade: 'assinatura',
    entidadeId: assinatura.id,
    detalhes: { plano: dados.plano, trialAte: dados.trialAte ?? null }
  })
  return c.json<Mensagem>({ mensagem: 'Plano atualizado.' })
})

plataformaRoutes.get('/auditoria', async (c) => {
  const lojaId = c.req.query('lojaId')
  const limite = Math.min(Math.max(Number(c.req.query('limite') ?? 100), 1), 500)
  const query = lojaId
    ? c.env.DB.prepare(
        `SELECT id, loja_id AS lojaId, usuario_id AS usuarioId, acao, entidade,
                entidade_id AS entidadeId, detalhes, criado_em AS criadoEm
           FROM auditoria WHERE loja_id = ? ORDER BY criado_em DESC LIMIT ?`
      ).bind(lojaId, limite)
    : c.env.DB.prepare(
        `SELECT id, loja_id AS lojaId, usuario_id AS usuarioId, acao, entidade,
                entidade_id AS entidadeId, detalhes, criado_em AS criadoEm
           FROM auditoria ORDER BY criado_em DESC LIMIT ?`
      ).bind(limite)
  const { results } = await query.all()
  return c.json({ itens: results })
})

plataformaRoutes.get('/resumo', async (c) => {
  const { results: lojasPorStatus } = await c.env.DB.prepare(
    'SELECT status, COUNT(*) AS total FROM lojas GROUP BY status'
  ).all<{ status: string; total: number }>()
  const { results: mrrPorPlano } = await c.env.DB.prepare(
    `SELECT a.plano, SUM(a.valor_centavos) AS valorCentavos, COUNT(*) AS lojas
       FROM assinaturas a
       JOIN (SELECT loja_id, MAX(criado_em) AS ultima FROM assinaturas GROUP BY loja_id) u
         ON u.loja_id = a.loja_id AND u.ultima = a.criado_em
      WHERE a.status = 'ativa' GROUP BY a.plano`
  ).all()
  const mrr = (mrrPorPlano as { valorCentavos: number }[]).reduce(
    (total, item) => total + item.valorCentavos,
    0
  )
  const { results: trials } = await c.env.DB.prepare(
    `SELECT l.id AS lojaId, l.nome, a.trial_ate AS trialAte
       FROM assinaturas a JOIN lojas l ON l.id = a.loja_id
      WHERE a.status = 'teste' AND a.trial_ate >= date('now')
      ORDER BY a.trial_ate LIMIT 100`
  ).all()
  const { results: inadimplentes } = await c.env.DB.prepare(
    `SELECT l.id AS lojaId, l.nome, a.plano, a.valor_centavos AS valorCentavos,
            a.proximo_vencimento AS vencimento,
            MAX(0, CAST(julianday('now') - julianday(a.proximo_vencimento) AS INTEGER)) AS diasAtraso
       FROM assinaturas a JOIN lojas l ON l.id = a.loja_id
       JOIN (SELECT loja_id, MAX(criado_em) AS ultima FROM assinaturas GROUP BY loja_id) u
         ON u.loja_id = a.loja_id AND u.ultima = a.criado_em
      WHERE a.status = 'inadimplente' ORDER BY a.proximo_vencimento LIMIT 100`
  ).all()
  const { results: linhasUso } = await c.env.DB.prepare(
    `SELECT l.id AS lojaId, l.nome,
            (SELECT COUNT(*) FROM tutores t WHERE t.loja_id = l.id) AS tutores,
            (SELECT COUNT(*) FROM animais a WHERE a.loja_id = l.id AND a.ativo = 1) AS animais,
            (SELECT COUNT(*) FROM usuarios u WHERE u.loja_id = l.id AND u.ativo = 1) AS usuarios,
            a.plano AS plano,
            (SELECT COUNT(*) FROM eventos e WHERE e.loja_id = l.id AND e.criado_em >= datetime('now', '-30 days')) AS eventos30d,
            (SELECT COUNT(*) FROM eventos e WHERE e.loja_id = l.id AND e.criado_em >= datetime('now', '-60 days') AND e.criado_em < datetime('now', '-30 days')) AS eventos30dAnteriores,
            (SELECT COUNT(*) FROM contatos c WHERE c.loja_id = l.id AND c.criado_em >= datetime('now', '-30 days')) AS contatos30d,
            (SELECT COUNT(*) FROM contatos c WHERE c.loja_id = l.id AND c.criado_em >= datetime('now', '-60 days') AND c.criado_em < datetime('now', '-30 days')) AS contatos30dAnteriores
       FROM lojas l
       LEFT JOIN assinaturas a ON a.id = (
         SELECT x.id FROM assinaturas x WHERE x.loja_id = l.id ORDER BY x.criado_em DESC LIMIT 1
       )
      ORDER BY eventos30d DESC LIMIT 100`
  ).all<{
    lojaId: string
    nome: string
    tutores: number
    animais: number
    usuarios: number
    plano: string | null
    eventos30d: number
    eventos30dAnteriores: number
    contatos30d: number
    contatos30dAnteriores: number
  }>()
  const novasLojas = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM lojas WHERE criado_em >= datetime('now', '-30 days')`
  ).first<{ total: number }>()
  const churn = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM lojas WHERE cancelada_em >= datetime('now', '-30 days')`
  ).first<{ total: number }>()
  const lojasAtivas = lojasPorStatus.find((item) => item.status === STATUS_LOJA.ATIVA)?.total ?? 0
  const uso = linhasUso.map((item) => {
    const plano = item.plano === 'essencial' || item.plano === 'pro' ? item.plano : 'pro'
    const limites = LIMITES_PLANOS[plano]
    return {
      ...item,
      risco: item.eventos30dAnteriores > 0 && item.eventos30d < item.eventos30dAnteriores / 2,
      pertoDoLimite:
        (limites.usuarios !== null && item.usuarios >= limites.usuarios * 0.8) ||
        (limites.animais !== null && item.animais >= limites.animais * 0.8),
      limiteUsuarios: limites.usuarios,
      limiteAnimais: limites.animais
    }
  })
  return c.json({
    mrrCentavos: mrr,
    mrrPorPlano,
    lojasPorStatus,
    inadimplentes,
    trials,
    novasLojas30d: novasLojas?.total ?? 0,
    cancelamentos30d: churn?.total ?? 0,
    ticketMedioCentavos: lojasAtivas ? Math.round(mrr / lojasAtivas) : 0,
    uso
  })
})

plataformaRoutes.get('/webhooks', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT evento_id AS eventoId, tipo, assinatura_id_externo AS assinaturaId,
            processado, criado_em AS criadoEm
       FROM webhooks_asaas ORDER BY criado_em DESC LIMIT 100`
  ).all()
  const resumo = await c.env.DB.prepare(
    `SELECT COUNT(*) AS recebidos, SUM(CASE WHEN processado = 1 THEN 1 ELSE 0 END) AS processados
       FROM webhooks_asaas`
  ).first<{ recebidos: number; processados: number }>()
  return c.json({
    itens: results,
    recebidos: resumo?.recebidos ?? 0,
    processados: resumo?.processados ?? 0
  })
})

plataformaRoutes.get('/erros', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT substr(criado_em, 1, 13) AS hora, COUNT(*) AS total
       FROM erros_api WHERE criado_em >= datetime('now', '-7 days')
      GROUP BY hora ORDER BY hora DESC LIMIT 168`
  ).all()
  return c.json({ itens: results })
})

plataformaRoutes.get('/conformidade', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT l.id AS lojaId, l.nome,
            (SELECT COUNT(*) FROM tutores t WHERE t.loja_id = l.id AND t.consentimento = 1 AND t.ativo = 1) AS consentimentosAtivos,
            (SELECT COUNT(*) FROM tutores t WHERE t.loja_id = l.id AND t.consentimento = 0) AS consentimentosRevogados,
            (SELECT COUNT(*) FROM auditoria a WHERE a.loja_id = l.id AND a.acao = 'exportar_dados_pessoais') AS exportacoes,
            (SELECT COUNT(*) FROM auditoria a WHERE a.loja_id = l.id AND a.acao = 'excluir_dados_pessoais') AS exclusoes
       FROM lojas l ORDER BY l.nome`
  ).all()
  return c.json({
    lojas: results,
    backupMaisRecente: await c.env.DB.prepare(
      `SELECT criado_em AS criadoEm, status FROM backups_execucoes ORDER BY criado_em DESC LIMIT 1`
    ).first()
  })
})

plataformaRoutes.post('/usuarios/:id/redefinir-senha', async (c) => {
  const dados = validar(
    z.object({
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const usuario = await c.env.DB.prepare(
    'SELECT id, loja_id FROM usuarios WHERE id = ? AND perfil != ?'
  )
    .bind(c.req.param('id'), PERFIS.ADMIN_PLATAFORMA)
    .first<{ id: string; loja_id: string }>()
  if (!usuario) throw naoEncontrado('Usuário de loja não encontrado.')
  const token = gerarToken()
  const agora = agoraIso()
  await c.env.DB.prepare(
    `INSERT INTO tokens (id, usuario_id, tipo, token_hash, expira_em, criado_em)
     VALUES (?, ?, 'recuperacao_senha', ?, ?, ?)`
  )
    .bind(
      crypto.randomUUID(),
      usuario.id,
      await hashToken(token),
      new Date(Date.now() + 3600_000).toISOString(),
      agora
    )
    .run()
  const link = `${c.env.APP_URL.replace(/\/+$/, '')}/redefinir-senha?token=${token}`
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    lojaId: usuario.loja_id,
    acao: 'admin_gerar_redefinicao_senha',
    entidade: 'usuario',
    entidadeId: usuario.id
  })
  return c.json({ link, expiraEm: new Date(Date.now() + 3600_000).toISOString() })
})

plataformaRoutes.get('/sessoes', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, criado_em AS criadoEm, expira_em AS expiraEm, revogado_em AS revogadoEm,
            ip, user_agent AS userAgent
       FROM sessoes WHERE usuario_id = ? ORDER BY criado_em DESC LIMIT 50`
  )
    .bind(c.get('usuario').id)
    .all()
  return c.json({ sessoes: results, atual: c.get('sessaoId') })
})

plataformaRoutes.post('/sessoes/:id/revogar', async (c) => {
  const dados = validar(
    z.object({
      senha: z.string().min(1),
      codigoMfa: z
        .string()
        .regex(/^\d{6}$/)
        .optional()
    }),
    await corpoJson(c)
  )
  await reautenticarAdmin(c, dados)
  const atualizada = await c.env.DB.prepare(
    'UPDATE sessoes SET revogado_em = ? WHERE id = ? AND usuario_id = ? AND revogado_em IS NULL'
  )
    .bind(agoraIso(), c.req.param('id'), c.get('usuario').id)
    .run()
  if (atualizada.meta.changes === 0) throw naoEncontrado('Sessão ativa não encontrada.')
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    acao: 'revogar_sessao_admin',
    entidade: 'sessao',
    entidadeId: c.req.param('id')
  })
  return c.json<Mensagem>({ mensagem: 'Sessão revogada.' })
})

plataformaRoutes.get('/seguranca/totp/status', async (c) => {
  const linha = await c.env.DB.prepare('SELECT totp_ativo FROM usuarios WHERE id = ?')
    .bind(c.get('usuario').id)
    .first<{ totp_ativo: number }>()
  if (!linha) throw naoEncontrado('Administrador não encontrado.')
  return c.json({ ativo: linha.totp_ativo === 1 })
})

plataformaRoutes.post('/seguranca/totp/iniciar', async (c) => {
  const adminId = c.get('usuario').id
  const admin = await c.env.DB.prepare('SELECT email, totp_ativo FROM usuarios WHERE id = ?')
    .bind(adminId)
    .first<{ email: string; totp_ativo: number }>()
  if (!admin) throw naoEncontrado('Administrador não encontrado.')
  if (admin.totp_ativo === 1)
    throw new AppError('MFA_JA_ATIVO', 'O segundo fator já está ativo.', 409)
  if (!c.env.JWT_SECRET)
    throw new AppError('CONFIG_AUSENTE', 'Segredo de sessão não configurado.', 500)
  const segredo = gerarSegredoTotp()
  const cifrado = await protegerSegredoTotp(segredo, c.env.JWT_SECRET)
  await c.env.DB.prepare('UPDATE usuarios SET totp_secret_pendente = ? WHERE id = ?')
    .bind(cifrado, adminId)
    .run()
  return c.json({ segredo, uri: uriTotp(admin.email, segredo) })
})

plataformaRoutes.post('/seguranca/totp/confirmar', async (c) => {
  const { codigo } = validar(z.object({ codigo: z.string().regex(/^\d{6}$/) }), await corpoJson(c))
  const adminId = c.get('usuario').id
  const linha = await c.env.DB.prepare('SELECT totp_secret_pendente FROM usuarios WHERE id = ?')
    .bind(adminId)
    .first<{ totp_secret_pendente: string | null }>()
  if (!linha?.totp_secret_pendente || !c.env.JWT_SECRET) {
    throw new AppError('MFA_NAO_INICIADO', 'Inicie a configuração antes de confirmar.', 409)
  }
  const segredo = await revelarSegredoTotp(linha.totp_secret_pendente, c.env.JWT_SECRET)
  if (!(await verificarCodigoTotp(segredo, codigo))) {
    throw new AppError('MFA_INVALIDO', 'Código de autenticação inválido.', 401)
  }
  await c.env.DB.prepare(
    'UPDATE usuarios SET totp_secret = ?, totp_secret_pendente = NULL, totp_ativo = 1 WHERE id = ?'
  )
    .bind(linha.totp_secret_pendente, adminId)
    .run()
  await registrarAuditoria(c.env.DB, {
    usuarioId: adminId,
    acao: 'ativar_mfa_admin',
    entidade: 'usuario',
    entidadeId: adminId
  })
  return c.json<Mensagem>({ mensagem: 'Autenticação de dois fatores ativada.' })
})

plataformaRoutes.get('/notas/:lojaId', async (c) => {
  const loja = await carregarLoja(c.env.DB, c.req.param('lojaId'))
  const linha = await c.env.DB.prepare('SELECT observacao_admin FROM lojas WHERE id = ?')
    .bind(loja.id)
    .first<{ observacao_admin: string | null }>()
  return c.json({ observacao: linha?.observacao_admin ?? '' })
})

plataformaRoutes.get('/lojas/:id/usuarios', async (c) => {
  const loja = await carregarLoja(c.env.DB, c.req.param('id'))
  const { results } = await c.env.DB.prepare(
    `SELECT id, nome, email, perfil, ativo FROM usuarios
      WHERE loja_id = ? ORDER BY nome`
  )
    .bind(loja.id)
    .all()
  return c.json({ usuarios: results })
})

plataformaRoutes.put('/notas/:lojaId', async (c) => {
  const { observacao } = validar(z.object({ observacao: z.string().max(5000) }), await corpoJson(c))
  const loja = await carregarLoja(c.env.DB, c.req.param('lojaId'))
  await c.env.DB.prepare('UPDATE lojas SET observacao_admin = ?, atualizado_em = ? WHERE id = ?')
    .bind(observacao, agoraIso(), loja.id)
    .run()
  await registrarAuditoria(c.env.DB, {
    usuarioId: c.get('usuario').id,
    lojaId: loja.id,
    acao: 'atualizar_nota_interna',
    entidade: 'loja',
    entidadeId: loja.id
  })
  return c.json<Mensagem>({ mensagem: 'Nota salva.' })
})
