import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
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
    const res = await app.request('/api/v1/assinaturas/atual', { headers: { cookie: cookieAmigo } }, ambiente.env)
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.status).toBe('teste')
    expect(assinatura.plano).toBe('essencial')
  })

  it('404 quando a loja ainda não tem assinatura', async () => {
    const res = await app.request('/api/v1/assinaturas/atual', { headers: { cookie: cookieBoi } }, ambiente.env)
    expect(res.status).toBe(404)
  })

  it('exige sessão', async () => {
    const res = await app.request('/api/v1/assinaturas/atual', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})

describe('POST /assinaturas/escolher', () => {
  it('cria a assinatura em teste grátis quando a loja não tem nenhuma', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      { ...json({ plano: 'pro' }), headers: { 'content-type': 'application/json', cookie: cookieBoi } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.plano).toBe('pro')
    expect(assinatura.valorCentavos).toBe(9900)
    expect(assinatura.status).toBe('teste')
    expect(assinatura.trialAte).toBeTruthy()
  })

  it('atualiza o plano de uma assinatura existente', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      { ...json({ plano: 'pro' }), headers: { 'content-type': 'application/json', cookie: cookieAmigo } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const assinatura = (await res.json()) as RespostaAssinatura
    expect(assinatura.plano).toBe('pro')
    expect(assinatura.valorCentavos).toBe(9900)
  })

  it('rejeita plano inválido com 422', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/escolher',
      { ...json({ plano: 'ouro' }), headers: { 'content-type': 'application/json', cookie: cookieAmigo } },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})

describe('POST /assinaturas/webhook', () => {
  const cabecalho = (token: string) => ({ 'content-type': 'application/json', 'asaas-access-token': token })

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
      .prepare("SELECT status FROM assinaturas WHERE assinatura_id_externo = 'sub_ficticia_amigo_fiel'")
      .first<{ status: string }>()
    expect(linha?.status).toBe('ativa')
  })

  it('bloqueia a loja quando o pagamento vence', async () => {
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

  it('aceita evento sem assinatura associada sem efeito', async () => {
    const res = await app.request(
      '/api/v1/assinaturas/webhook',
      {
        method: 'POST',
        headers: cabecalho('token-de-teste'),
        body: JSON.stringify({ id: 'evt-sem-sub', event: 'PAYMENT_RECEIVED', payment: { id: 'pay-3' } })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
  })
})
