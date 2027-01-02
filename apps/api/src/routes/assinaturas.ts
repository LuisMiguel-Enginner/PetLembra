import { Hono, type Context } from 'hono'
import {
  EscolherPlanoSchema,
  DIAS_TESTE_GRATIS,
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

/** Chamada ao Asaas. Erro vira mensagem para o dono, sem dados pessoais no log. */
async function asaas<T>(c: Context<AppEnv>, caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const resposta = await fetch(`${c.env.ASAAS_BASE_URL ?? ASAAS_BASE}${caminho}`, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      'user-agent': 'PetLembra',
      access_token: c.env.ASAAS_API_KEY ?? ''
    },
    body: corpo ? JSON.stringify(corpo) : undefined
  }).catch(() => null)
  if (!resposta?.ok) {
    console.error(JSON.stringify({ nivel: 'erro', evento: 'asaas', status: resposta?.status, caminho: caminho.split('/')[1] }))
    throw new AppError('COBRANCA_INDISPONIVEL', 'Não foi possível gerar a cobrança. Confira o CPF/CNPJ da loja e tente de novo.', 502)
  }
  return resposta.json() as Promise<T>
}

/**
 * Cria a assinatura mensal no Asaas com a 1ª cobrança no fim do teste grátis,
 * quando houver, ou atualiza o valor da que já existe. Devolve o link de pagamento.
 * Sem `ASAAS_API_KEY` (desenvolvimento) a assinatura fica só local.
 */
async function cobrar(c: Context<AppEnv>, linhaId: string, plano: Plano): Promise<string | undefined> {
  if (!c.env.ASAAS_API_KEY) return undefined
  const loja = c.get('loja')
  const atual = await c.env.DB.prepare(
    'SELECT assinatura_id_externo AS id, trial_ate AS trialAte FROM assinaturas WHERE id = ?'
  )
    .bind(linhaId)
    .first<{ id: string | null; trialAte: string | null }>()
  const value = VALOR_PLANOS[plano] / 100
  const description = `PetLembra — plano ${plano}`
  let id = atual?.id

  if (id) {
    await asaas(c, `/subscriptions/${id}`, 'PUT', { value, description, updatePendingPayments: true })
  } else {
    if (!loja.cnpj) {
      throw new AppError('CNPJ_AUSENTE', 'Preencha o CPF ou CNPJ da loja em Configurações antes de assinar.', 400)
    }
    const hoje = hojeSaoPaulo()
    const proximoVencimento =
      atual?.trialAte && atual.trialAte >= hoje ? atual.trialAte : hoje
    const cliente = await asaas<{ id: string }>(c, '/customers', 'POST', {
      name: loja.nome,
      email: loja.email,
      cpfCnpj: loja.cnpj
    })
    const criada = await asaas<{ id: string }>(c, '/subscriptions', 'POST', {
      customer: cliente.id,
      billingType: 'UNDEFINED', // o cliente escolhe Pix, boleto ou cartão
      nextDueDate: proximoVencimento,
      value,
      cycle: 'MONTHLY',
      description
    })
    id = criada.id
    await c.env.DB.prepare(
      'UPDATE assinaturas SET cliente_id_externo = ?, assinatura_id_externo = ?, proximo_vencimento = ? WHERE id = ?'
    )
      .bind(cliente.id, id, proximoVencimento, linhaId)
      .run()
  }

  const cobrancas = await asaas<{ data: { status: string; invoiceUrl: string }[] }>(c, `/subscriptions/${id}/payments`)
  return cobrancas.data.find((cobranca) => cobranca.status === 'PENDING' || cobranca.status === 'OVERDUE')?.invoiceUrl
}

/** GET /assinaturas/atual — assinatura da loja da sessão (404 se não houver). */
assinaturasRoutes.get('/atual', exigirSessao, async (c) => {
  const linha = await carregarAssinatura(c.env.DB, c.get('loja').id)
  if (!linha) throw naoEncontrado('A loja ainda não tem uma assinatura.')
  return c.json<Assinatura>(mapearAssinatura(linha))
})

/**
 * POST /assinaturas/escolher — escolhe o plano. A 1ª cobrança vence
 * no mesmo dia e as seguintes todo mês. Restrito ao dono.
 */
assinaturasRoutes.post('/escolher', exigirSessao, exigirPerfil('dono'), async (c) => {
  const { plano } = validar(EscolherPlanoSchema, await corpoJson(c))
  if (
    c.env.ENVIRONMENT === 'production' &&
    (!c.env.ASAAS_API_KEY || !c.env.ASAAS_WEBHOOK_TOKEN)
  ) {
    throw new AppError(
      'COBRANCA_INDISPONIVEL',
      'O pagamento online ainda não está configurado. Você pode iniciar o teste grátis ou tentar novamente mais tarde.',
      503
    )
  }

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
    // Sem teste grátis: fica aguardando o 1º pagamento, confirmado pelo webhook.
    await c.env.DB.prepare(
      `INSERT INTO assinaturas
         (id, loja_id, provedor, plano, valor_centavos, status, proximo_vencimento, criado_em, atualizado_em)
       VALUES (?, ?, 'asaas', ?, ?, ?, ?, ?, ?)`
    )
      .bind(crypto.randomUUID(), lojaId, plano, valorCentavos, STATUS_ASSINATURA.INADIMPLENTE, hojeSaoPaulo(), agora, agora)
      .run()
  }

  const gravada = await carregarAssinatura(c.env.DB, lojaId)
  if (!gravada) throw naoEncontrado('Assinatura não encontrada.')
  const linkPagamento = await cobrar(c, gravada.id, plano)

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'escolher_plano',
    entidade: 'assinatura',
    detalhes: { plano }
  })

  const linha = await carregarAssinatura(c.env.DB, lojaId)
  if (!linha) throw naoEncontrado('Assinatura não encontrada.')
  return c.json<Assinatura & { linkPagamento?: string }>({ ...mapearAssinatura(linha), linkPagamento })
})

/** POST /assinaturas/teste-gratis — inicia o teste opt-in, sem cobrança automática. */
assinaturasRoutes.post('/teste-gratis', exigirSessao, exigirPerfil('dono'), async (c) => {
  const { plano } = validar(EscolherPlanoSchema, await corpoJson(c))
  const loja = c.get('loja')
  if (loja.status !== STATUS_LOJA.ATIVA) {
    throw new AppError('LOJA_INATIVA', 'Uma loja bloqueada não pode iniciar o teste grátis.', 403)
  }

  const lojaId = loja.id
  const estado = await c.env.DB.prepare(
    `SELECT
       EXISTS(SELECT 1 FROM assinaturas WHERE loja_id = ? AND trial_ate IS NOT NULL) AS jaUsouTeste,
       (SELECT id FROM assinaturas WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1) AS id,
       (SELECT status FROM assinaturas WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1) AS status,
       (SELECT assinatura_id_externo FROM assinaturas WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1) AS assinaturaIdExterno`
  )
    .bind(lojaId, lojaId, lojaId, lojaId)
    .first<{
      jaUsouTeste: number
      id: string | null
      status: StatusAssinatura | null
      assinaturaIdExterno: string | null
    }>()
  if (!estado) throw naoEncontrado('Estado da assinatura não encontrado.')
  if (estado.jaUsouTeste) {
    throw new AppError('TESTE_JA_UTILIZADO', 'O teste grátis já foi usado nesta loja.', 409)
  }

  if (
    estado.assinaturaIdExterno ||
    estado.status === STATUS_ASSINATURA.ATIVA
  ) {
    throw new AppError(
      'TESTE_INDISPONIVEL',
      'Não é possível iniciar um teste com uma assinatura ou cobrança existente.',
      409
    )
  }

  const agora = agoraIso()
  const ultimoDiaTeste = somarDias(hojeSaoPaulo(), DIAS_TESTE_GRATIS - 1)
  const existente = estado.id !== null
  const assinaturaId = estado.id ?? crypto.randomUUID()
  try {
    if (existente) {
      const resultado = await c.env.DB.prepare(
        `UPDATE assinaturas
            SET plano = ?, valor_centavos = ?, status = ?, trial_ate = ?,
                proximo_vencimento = NULL, atualizado_em = ?
          WHERE id = ? AND trial_ate IS NULL
            AND assinatura_id_externo IS NULL AND status != ?`
      )
        .bind(
          plano,
          VALOR_PLANOS[plano],
          STATUS_ASSINATURA.TESTE,
          ultimoDiaTeste,
          agora,
          assinaturaId,
          STATUS_ASSINATURA.ATIVA
        )
        .run()
      if (resultado.meta.changes !== 1) {
        throw new AppError('TESTE_JA_UTILIZADO', 'O teste grátis já foi usado nesta loja.', 409)
      }
    } else {
      await c.env.DB.prepare(
        `INSERT INTO assinaturas
           (id, loja_id, provedor, plano, valor_centavos, status, trial_ate, criado_em, atualizado_em)
         VALUES (?, ?, 'asaas', ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          assinaturaId,
          lojaId,
          plano,
          VALOR_PLANOS[plano],
          STATUS_ASSINATURA.TESTE,
          ultimoDiaTeste,
          agora,
          agora
        )
        .run()
    }
  } catch (erro) {
    if (erro instanceof Error && erro.message.includes('UNIQUE constraint failed')) {
      throw new AppError('TESTE_JA_UTILIZADO', 'O teste grátis já foi usado nesta loja.', 409)
    }
    if (erro instanceof AppError) throw erro
    throw erro
  }

  await registrarAuditoria(c.env.DB, {
    lojaId,
    usuarioId: c.get('usuario').id,
    acao: 'iniciar_teste_gratis',
    entidade: 'assinatura',
    entidadeId: assinaturaId,
    detalhes: { plano, dias: DIAS_TESTE_GRATIS }
  })

  return c.json<Assinatura>({
    id: assinaturaId,
    status: STATUS_ASSINATURA.TESTE,
    plano,
    valorCentavos: VALOR_PLANOS[plano],
    trialAte: ultimoDiaTeste
  })
})

/** Aplica o efeito de um evento do Asaas à assinatura e à loja correlacionadas. */
async function aplicarEvento(
  c: Context<AppEnv>,
  tipo: string,
  assinaturaIdExterno: string
): Promise<void> {
  const assinatura = await c.env.DB.prepare(
    'SELECT id, loja_id, trial_ate FROM assinaturas WHERE assinatura_id_externo = ?'
  )
    .bind(assinaturaIdExterno)
    .first<{ id: string; loja_id: string; trial_ate: string | null }>()
  if (!assinatura) return

  let statusAssinatura: StatusAssinatura
  let statusLoja: StatusLoja
  switch (tipo) {
    case EVENTOS_ASSINATURA.PAGAMENTO_RECEBIDO:
    case 'PAYMENT_CONFIRMED': // cartão aprovado
      statusAssinatura = STATUS_ASSINATURA.ATIVA
      statusLoja = STATUS_LOJA.ATIVA
      break
    case EVENTOS_ASSINATURA.PAGAMENTO_VENCIDO:
      if (assinatura.trial_ate && assinatura.trial_ate >= hojeSaoPaulo()) {
        statusAssinatura = STATUS_ASSINATURA.TESTE
        statusLoja = STATUS_LOJA.ATIVA
      } else {
        statusAssinatura = STATUS_ASSINATURA.INADIMPLENTE
        statusLoja = STATUS_LOJA.BLOQUEADA
      }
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
  if (tipo === EVENTOS_ASSINATURA.ASSINATURA_CANCELADA) {
    await c.env.DB.prepare('UPDATE assinaturas SET assinatura_id_externo = NULL WHERE id = ?')
      .bind(assinatura.id)
      .run()
  }
  await c.env.DB.prepare(
    `UPDATE lojas SET status = ?, bloqueio_origem = ?, atualizado_em = ?
      WHERE id = ? AND COALESCE(bloqueio_origem, '') <> 'admin'`
  )
    .bind(
      statusLoja,
      statusLoja === STATUS_LOJA.BLOQUEADA ? 'asaas' : null,
      agora,
      assinatura.loja_id
    )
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
  if (c.req.header('asaas-access-token') !== token) {
    throw new AppError('WEBHOOK_NAO_AUTORIZADO', 'Token de webhook inválido.', 401)
  }

  const evento = validar(WebhookAsaasSchema, await corpoJson(c))

  const jaProcessado = await c.env.DB.prepare(
    'SELECT id FROM webhooks_asaas WHERE evento_id = ?'
  )
    .bind(evento.id)
    .first<{ id: string }>()
  if (jaProcessado) return c.json({ ok: true, repetido: true })

  // Eventos de cobrança trazem `payment`; os de assinatura trazem `subscription`.
  const assinaturaIdExterno =
    evento.payment?.subscription ?? (evento as { subscription?: { id?: string } }).subscription?.id ?? null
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
