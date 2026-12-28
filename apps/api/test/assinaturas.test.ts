import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import { hojeSaoPaulo, somarDias } from '../src/lib/datas'
import {
  criarAmbiente,
  DONO_AMIGO_FIEL,
  DONO_BOI_FORTE,
  entrarComo,
  type Ambiente
} from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookieAmigo: string
let cookieBoi: string

interface RespostaAssinatura {
  id: string
  status: string
  plano: string
  valorCentavos: number
  trialAte?: string
}

function json(corpo: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo)
  }
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookieAmigo = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
  cookieBoi = await entrarComo(app, ambiente.env, DONO_BOI_FORTE)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /assinaturas/atual', () => {
  it('devolve a assinatura da loja da sessão', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/atual',
      { headers: { cookie: cookieAmigo } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.status).toBe('teste')
    expect(assinatura.plano).toBe('essencial')
  })

  it('404 quando a loja ainda não tem assinatura', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/atual',
      { headers: { cookie: cookieBoi } },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })

  it('exige sessão', async () => {
    const res = await app.request('/api/v1/assinaturas/atual', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})

describe('POST /assinaturas/escolher', () => {
  it('não altera o banco quando o checkout de produção não está configurado', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      {
        ...json({ plano: 'pro' }),
        headers: { 'content-type': 'application/json', cookie: cookieBoi }
      },
      { ...ambiente.env, ENVIRONMENT: 'production' }
    )
    expect(res.status).toBe(503)
    expect(await ambiente.db
      .prepare("SELECT 1 FROM assinaturas WHERE loja_id = '22222222-2222-4222-8222-222222222222'")
      .first()).toBeNull()
  })

  it('oferece três dias de teste, sem cobrar, e não permite reutilização', async () => {
    const iniciar = () =>
      app.request(
        '/api/v1/assinaturas/teste-gratis',
        {
          ...json({ plano: 'essencial' }),
          headers: { 'content-type': 'application/json', cookie: cookieBoi }
        },
        ambiente.env
      )

    try {
      const primeiro = await iniciar()
      expect(primeiro.status).toBe(200)
      const assinatura = (await primeiro.json()) as RespostaAssinatura
      expect(assinatura.status).toBe('teste')
      expect(assinatura.trialAte).toBe(somarDias(hojeSaoPaulo(), 2))

      const repetido = await iniciar()
      expect(repetido.status).toBe(409)

      const acessoDuranteTeste = await app.request(
        '/api/v1/fila',
        { headers: { cookie: cookieBoi } },
        { ...ambiente.env, COBRANCA_OBRIGATORIA: 'sim' }
      )
      expect(acessoDuranteTeste.status).toBe(200)
    } finally {
      await ambiente.db
        .prepare("DELETE FROM assinaturas WHERE loja_id = '22222222-2222-4222-8222-222222222222'")
        .run()
    }
  })

  it('cria a assinatura aguardando o 1º pagamento', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      {
        ...json({ plano: 'pro' }),
        headers: { 'content-type': 'application/json', cookie: cookieBoi }
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.plano).toBe('pro')
    expect(assinatura.valorCentavos).toBe(16500)
    expect(assinatura.status).toBe('inadimplente')
    expect(assinatura.trialAte).toBeFalsy()
  })

  it('atualiza o plano de uma assinatura existente', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      {
        ...json({ plano: 'pro' }),
        headers: { 'content-type': 'application/json', cookie: cookieAmigo }
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.plano).toBe('pro')
    expect(assinatura.valorCentavos).toBe(16500)
  })

  it('com o Asaas configurado, agenda a cobrança no fim do teste grátis', async () => {
    const trialResponse = await app.request(
      '/api/v1/assinaturas/teste-gratis',
      {
        ...json({ plano: 'essencial' }),
        headers: { 'content-type': 'application/json', cookie: cookieBoi }
      },
      ambiente.env
    )
    expect(trialResponse.status).toBe(200)
    const trial = (await trialResponse.json()) as RespostaAssinatura

    const enviados: { url: string; corpo?: string }[] = []
    vi.stubGlobal('fetch', async (url: string, opcoes?: { body?: string }) => {
      enviados.push({ url, corpo: opcoes?.body })
      return Response.json(
        url.endsWith('/payments')
          ? { data: [{ status: 'PENDING', invoiceUrl: 'https://asaas.test/i/1' }] }
          : { id: url.endsWith('/customers') ? 'cus_1' : 'sub_1' }
      )
    })

    await ambiente.env.DB.prepare("UPDATE lojas SET cnpj = '12345678000190'").run()
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      {
        ...json({ plano: 'pro' }),
        headers: { 'content-type': 'application/json', cookie: cookieBoi }
      },
      { ...ambiente.env, ASAAS_API_KEY: 'chave-de-teste' }
    )
    vi.unstubAllGlobals()
    expect(res.status).toBe(200)
    expect(((await res.json()) as { linkPagamento: string }).linkPagamento).toBe(
      'https://asaas.test/i/1'
    )
    expect(JSON.parse(enviados[1]!.corpo!)).toMatchObject({
      value: 165,
      cycle: 'MONTHLY',
      nextDueDate: trial.trialAte
    })
    const gravada = await ambiente.db
      .prepare(
        "SELECT proximo_vencimento AS proximoVencimento FROM assinaturas WHERE loja_id = '22222222-2222-4222-8222-222222222222'"
      )
      .first<{ proximoVencimento: string }>()
    expect(gravada?.proximoVencimento).toBe(trial.trialAte)
    await ambiente.db
      .prepare(
        "UPDATE assinaturas SET status = 'inadimplente', trial_ate = NULL WHERE loja_id = '22222222-2222-4222-8222-222222222222'"
      )
      .run()
  })

  it('bloqueia a loja que não pagou, mas deixa abrir a assinatura', async () => {
    const env = { ...ambiente.env, COBRANCA_OBRIGATORIA: 'sim' }
    const pedir = (caminho: string) => app.request(caminho, { headers: { cookie: cookieBoi } }, env)
    expect((await pedir('/api/v1/fila')).status).toBe(403)
    expect((await pedir('/api/v1/assinaturas/atual')).status).toBe(200)
    expect((await pedir('/api/v1/auth/sessao')).status).toBe(200)
  })

  it('rejeita plano inválido com 422', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      {
        ...json({ plano: 'ouro' }),
        headers: { 'content-type': 'application/json', cookie: cookieAmigo }
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})

describe('POST /assinaturas/webhook', () => {
  const cabecalho = (token: string) => ({
    'content-type': 'application/json',
    'asaas-access-token': token
  })

  it('rejeita token inválido com 401', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/webhook',
      {
        method: 'POST',
        headers: cabecalho('token-errado'),
        body: JSON.stringify({ id: 'evt-1', event: 'PAYMENT_RECEIVED' })
      },
      ambiente.env
    )
    expect(res.status).toBe(401)
  })

  it('aplica o pagamento recebido e é idempotente por id de evento', async () => {
    const corpo = {
      id: 'evt-recebido-1',
      event: 'PAYMENT_RECEIVED',
      payment: { id: 'pay-1', subscription: 'sub_ficticia_amigo_fiel', status: 'RECEIVED' }
    }
    const primeiro = await app.request(
      '/api/v1/assinaturas/webhook',
      { method: 'POST', headers: cabecalho('token-de-teste'), body: JSON.stringify(corpo) },
      ambiente.env
    )
    expect(primeiro.status).toBe(200)
    expect(((await primeiro.json()) as { repetido?: boolean }).repetido).toBeUndefined()

    const segundo = await app.request(
      '/api/v1/assinaturas/webhook',
      { method: 'POST', headers: cabecalho('token-de-teste'), body: JSON.stringify(corpo) },
      ambiente.env
    )
    expect(segundo.status).toBe(200)
    expect(((await segundo.json()) as { repetido?: boolean }).repetido).toBe(true)

    const linha = await ambiente.db
      .prepare(
        "SELECT status FROM assinaturas WHERE assinatura_id_externo = 'sub_ficticia_amigo_fiel'"
      )
      .first<{ status: string }>()
    expect(linha?.status).toBe('ativa')
  })

  it('bloqueia a loja quando o pagamento vence', async () => {
    await ambiente.db
      .prepare(
        "UPDATE assinaturas SET trial_ate = '2000-01-01' WHERE assinatura_id_externo = 'sub_ficticia_amigo_fiel'"
      )
      .run()

    const res = await app.request(
      '/api/v1/assinaturas/webhook',
      {
        method: 'POST',
        headers: cabecalho('token-de-teste'),
        body: JSON.stringify({
          id: 'evt-vencido-1',
          event: 'PAYMENT_OVERDUE',
          payment: { id: 'pay-2', subscription: 'sub_ficticia_amigo_fiel', status: 'OVERDUE' }
        })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)

    const loja = await ambiente.db
      .prepare("SELECT status FROM lojas WHERE id = '11111111-1111-4111-8111-111111111111'")
      .first<{ status: string }>()
    expect(loja?.status).toBe('bloqueada')
  })

  it('mantém a loja liberada durante o período de cortesia', async () => {
    await ambiente.db
      .prepare(
        "UPDATE assinaturas SET trial_ate = '2099-01-15' WHERE assinatura_id_externo = 'sub_ficticia_amigo_fiel'"
      )
      .run()
    await ambiente.db
      .prepare(
        "UPDATE lojas SET status = 'ativa' WHERE id = '11111111-1111-4111-8111-111111111111'"
      )
      .run()

    const res = await app.request(
      '/api/v1/assinaturas/webhook',
      {
        method: 'POST',
        headers: cabecalho('token-de-teste'),
        body: JSON.stringify({
          id: 'evt-vencido-durante-cortesia',
          event: 'PAYMENT_OVERDUE',
          payment: { id: 'pay-4', subscription: 'sub_ficticia_amigo_fiel', status: 'OVERDUE' }
        })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)

    const loja = await ambiente.db
      .prepare("SELECT status FROM lojas WHERE id = '11111111-1111-4111-8111-111111111111'")
      .first<{ status: string }>()
    expect(loja?.status).toBe('ativa')
  })

  it('aceita evento sem assinatura associada sem efeito', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/webhook',
      {
        method: 'POST',
        headers: cabecalho('token-de-teste'),
        body: JSON.stringify({
          id: 'evt-sem-sub',
          event: 'PAYMENT_RECEIVED',
          payment: { id: 'pay-3' }
        })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
  })
})
