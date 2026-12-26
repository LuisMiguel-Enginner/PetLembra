import { Hono, type Context } from 'hono'
import {
  DIAS_TESTE_GRATIS,
  EscolherPlanoSchema,
  EVENTOS_ASSINATURA,
  PLANOS,
  STATUS_ASSINATURA,
  STATUS_LOJA,
  VALOR_PLANOS,
  WebhookAsaasSchema,
  type Assinatura,
  type Plano,
  type StatusAssinatura,
  type StatusLoja
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError, naoEncontrado } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { hojeSaoPaulo, somarDias } from '../lib/datas'
import { COLUNAS_ASSINATURA, mapearAssinatura, type LinhaAssinatura } from '../lib/banco'
import { registrarAuditoria } from '../lib/auditoria'
import { segredosIguais } from '../lib/senha'
import { exigirPerfil, exigirSessao } from '../middlewares/autenticacao'

/** Assinaturas (Asaas) e webhook idempotente (Onda 4 / B13). */
export const assinaturasRoutes = new Hono<AppEnv>()

/** Base da API do Asaas. */
const ASAAS_BASE = 'https://api.asaas.com/v3'

/** Carrega a assinatura mais recente da loja, se existir. */
async function carregarAssinatura(
  db: AppEnv['Bindings']['DB'],
  lojaId: string
): Promise<LinhaAssinatura | null> {
  return db
    .prepare(
      `SELECT ${COLUNAS_ASSINATURA} FROM assinaturas WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1`
    )
    .bind(lojaId)
    .first<LinhaAssinatura>()
}

/**
 * Cria (ou reaproveita) o cliente e a assinatura no Asaas e guarda os ids
 * externos. Só roda em produção com `ASAAS_API_KEY` configurada; em
 * desenvolvimento e teste a cobrança fica apenas local (ver PENDENCIAS.md).
 */
async function sincronizarComAsaas(c: Context<AppEnv>, lojaId: string, plano: Plano): Promise<void> {
  const chave = c.env.ASAAS_API_KEY
  if (c.env.ENVIRONMENT !== 'production' || !chave) return

  const loja = c.get('loja')
  const cabecalhos = { 'content-type': 'application/json', access_token: chave }
  const valorReais = VALOR_PLANOS[plano] / 100

  try {
    const cliente = await fetch(`${ASAAS_BASE}/customers`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({
        name: loja.nome,
        email: loja.email,
        cpfCnpj: loja.cnpj
      })
    }).then((r) => r.json() as Promise<{ id?: string }>)

    const proximoVencimento = hojeSaoPaulo()
    const assinatura = await fetch(`${ASAAS_BASE}/subscriptions`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({
        customer: cliente.id,
        billingType: 'BOLETO',
        nextDueDate: proximoVencimento,
        value: valorReais,
        cycle: 'MONTHLY',
        description: `PetLembra — plano ${plano}`
      })
    }).then((r) => r.json() as Promise<{ id?: string }>)

    await c.env.DB.prepare(
      `UPDATE assinaturas
          SET cliente_id_externo = ?, assinatura_id_externo = ?, atualizado_em = ?
        WHERE loja_id = ?`
    )
      .bind(cliente.id ?? null, assinatura.id ?? null, agoraIso(), lojaId)
      .run()
  } catch (erro) {
    // Falha de integração não impede o uso local; registra sem dados pessoais.
    console.error(
      JSON.stringify({
        nivel: 'erro',
        evento: 'asaas_sincronizar',
        mensagem: erro instanceof Error ? erro.message : 'falha'
      })
    )
  }
}

/** GET /assinaturas/atual — assinatura da loja da sessão (404 se não houver). */
assinaturasRoutes.get('/atual', exigirSessao, async (c) => {
  const linha = await carregarAssinatura(c.env.DB, c.get('loja').id)
  if (!linha) throw naoEncontrado('A loja ainda não tem uma assinatura.')
  return c.json<Assinatura>(mapearAssinatura(linha))
})

/**
 * POST /assinaturas/escolher — escolhe o plano. Sem assinatura prévia, cria a
 * assinatura em teste grátis (14 dias). Restrito ao dono.
 */
assinaturasRoutes.post('/escolher', exigirSessao, exigirPerfil('dono'), async (c) => {
  const { plano } = validar(EscolherPlanoSchema, await corpoJson(c))
  const lojaId = c.get('loja').id
  const valorCentavos = VALOR_PLANOS[plano]
  const agora = agoraIso()

  const existente = await carregarAssinatura(c.env.DB, lojaId)
  if (existente) {
    await c.env.DB.prepare(
      'UPDATE assinaturas SET plano = ?, valor_centavos = ?, atualizado_em = ? WHERE id = ?'
    )
      .bind(plano, valorCentavos, agora, existente.id)
      .run()
  } else {
    const trialAte = somarDias(hojeSaoPaulo(), DIAS_TESTE_GRATIS)
    await c.env.DB.prepare(
      `INSERT INTO assinaturas
         (id, loja_id, provedor, plano, valor_centavos, status, trial_ate, proximo_vencimento, criado_em, atualizado_em)
       VALUES (?, ?, 'asaas', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        lojaId,
        plano,
        valorCentavos,
        STATUS_ASSINATURA.TESTE,
        trialAte,
        trialAte,
        agora,
        agora
      )
      .run()
  }

  await sincronizarComAsaas(c, lojaId, plano)

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'escolher_plano',
    entidade: 'assinatura',
    detalhes: { plano }
  })

  const linha = await carregarAssinatura(c.env.DB, lojaId)
  if (!linha) throw naoEncontrado('Assinatura não encontrada.')
  return c.json<Assinatura>(mapearAssinatura(linha))
})

/** Aplica o efeito de um evento do Asaas à assinatura e à loja correlacionadas. */
async function aplicarEvento(
  c: Context<AppEnv>,
  tipo: string,
  assinaturaIdExterno: string
): Promise<void> {
  const assinatura = await c.env.DB.prepare(
    'SELECT id, loja_id FROM assinaturas WHERE assinatura_id_externo = ?'
  )
    .bind(assinaturaIdExterno)
    .first<{ id: string; loja_id: string }>()
  if (!assinatura) return

  let statusAssinatura: StatusAssinatura
  let statusLoja: StatusLoja
  switch (tipo) {
    case EVENTOS_ASSINATURA.PAGAMENTO_RECEBIDO:
      statusAssinatura = STATUS_ASSINATURA.ATIVA
      statusLoja = STATUS_LOJA.ATIVA
      break
    case EVENTOS_ASSINATURA.PAGAMENTO_VENCIDO:
      statusAssinatura = STATUS_ASSINATURA.INADIMPLENTE
      statusLoja = STATUS_LOJA.BLOQUEADA
      break
    case EVENTOS_ASSINATURA.ASSINATURA_CANCELADA:
      statusAssinatura = STATUS_ASSINATURA.CANCELADA
      statusLoja = STATUS_LOJA.BLOQUEADA
      break
    default:
      return
  }

  const agora = agoraIso()
  await c.env.DB.prepare('UPDATE assinaturas SET status = ?, atualizado_em = ? WHERE id = ?')
    .bind(statusAssinatura, agora, assinatura.id)
    .run()
  await c.env.DB.prepare('UPDATE lojas SET status = ?, atualizado_em = ? WHERE id = ?')
    .bind(statusLoja, agora, assinatura.loja_id)
    .run()

  await registrarAuditoria(c.env.DB, {
    lojaId: assinatura.loja_id,
    acao: 'webhook_assinatura',
    entidade: 'assinatura',
    entidadeId: assinatura.id,
    detalhes: { evento: tipo }
  })
}

/**
 * POST /assinaturas/webhook — recebe os eventos do Asaas. Valida o token do
 * cabeçalho `asaas-access-token` e é idempotente pelo `id` do evento (a entrega
 * do Asaas é "ao menos uma vez"). Sempre responde 200 para eventos aceitos.
 */
assinaturasRoutes.post('/webhook', async (c) => {
  const token = c.env.ASAAS_WEBHOOK_TOKEN
  if (!token) {
    throw new AppError('CONFIG_AUSENTE', 'Servidor sem token de webhook configurado.', 500)
  }
  const recebido = c.req.header('asaas-access-token')
  if (!recebido || !segredosIguais(recebido, token)) {
    throw new AppError('WEBHOOK_NAO_AUTORIZADO', 'Token de webhook inválido.', 401)
  }

  const evento = validar(WebhookAsaasSchema, await corpoJson(c))

  const jaProcessado = await c.env.DB.prepare(
    'SELECT id FROM webhooks_asaas WHERE evento_id = ?'
  )
    .bind(evento.id)
    .first<{ id: string }>()
  if (jaProcessado) return c.json({ ok: true, repetido: true })

  const assinaturaIdExterno = evento.payment?.subscription ?? null
  await c.env.DB.prepare(
    `INSERT INTO webhooks_asaas (id, evento_id, tipo, assinatura_id_externo, processado, criado_em)
     VALUES (?, ?, ?, ?, 1, ?)`
  )
    .bind(crypto.randomUUID(), evento.id, evento.event, assinaturaIdExterno, agoraIso())
    .run()

  if (assinaturaIdExterno) await aplicarEvento(c, evento.event, assinaturaIdExterno)

  return c.json({ ok: true })
})

/** Reexporta o valor padrão de plano para uso em testes e sementes. */
export const PLANO_PADRAO = PLANOS.ESSENCIAL
