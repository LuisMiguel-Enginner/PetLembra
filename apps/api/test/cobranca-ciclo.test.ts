import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import { hojeSaoPaulo, somarDias } from '../src/lib/datas'
import { criarAmbiente } from './ajuda/ambiente'

let ambiente: Awaited<ReturnType<typeof criarAmbiente>>
let env: Record<string, unknown>
const app = createApp()
const enviados: { url: string; corpo?: string }[] = []
const LOJA = '22222222-2222-4222-8222-222222222222'

beforeAll(async () => {
  ambiente = await criarAmbiente()
  env = {
    ...ambiente.env,
    COBRANCA_OBRIGATORIA: 'sim',
    ASAAS_API_KEY: 'chave-falsa',
    ASAAS_WEBHOOK_TOKEN: 'token-falso'
  }
  vi.stubGlobal('fetch', async (url: string, opcoes?: { body?: string }) => {
    enviados.push({ url, corpo: opcoes?.body })
    return Response.json(
      url.endsWith('/payments')
        ? { data: [{ status: 'PENDING', invoiceUrl: 'https://asaas.test/i/1' }] }
        : { id: url.endsWith('/customers') ? 'cus_1' : 'sub_1' }
    )
  })
})
afterAll(async () => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  await ambiente.encerrar()
})

const pedir = (caminho: string, headers: Record<string, string>, corpo?: object) =>
  app.request(
    `/api/v1${caminho}`,
    {
      method: corpo ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', ...headers },
      body: corpo ? JSON.stringify(corpo) : undefined
    },
    env
  )
async function entrar() {
  const res = await pedir('/auth/login', {}, { email: 'dono@boiforte.com.br', senha: 'petlembra123' })
  return { cookie: res.headers.get('set-cookie')!.split(';')[0]! }
}
const fila = async () => (await pedir('/fila', await entrar())).status
let n = 0
const avisar = (corpo: object) =>
  pedir('/assinaturas/webhook', { 'asaas-access-token': 'token-falso' }, { id: `evt_${++n}`, ...corpo })
const pagamento = (event: string) => avisar({ event, payment: { id: 'pay_1', subscription: 'sub_1' } })

describe('ciclo da cobrança', () => {
  const hoje = hojeSaoPaulo()
  const irPara = (dias: number) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${somarDias(hoje, dias)}T15:00:00Z`))
  }

  it('teste grátis libera e a 1ª cobrança vence no último dia', async () => {
    expect(await fila()).toBe(403)
    expect((await pedir('/assinaturas/teste-gratis', await entrar(), { plano: 'pro' })).status).toBe(200)
    await ambiente.env.DB.prepare("UPDATE lojas SET cnpj = '12345678000190' WHERE id = ?").bind(LOJA).run()
    expect((await pedir('/assinaturas/escolher', await entrar(), { plano: 'pro' })).status).toBe(200)
    const assinatura = enviados.find((e) => e.url.endsWith('/subscriptions'))!
    expect(JSON.parse(assinatura.corpo!).nextDueDate).toBe(somarDias(hoje, 2))
    irPara(2)
    expect(await fila()).toBe(200)
  })

  it('no dia seguinte bloqueia quem não pagou e o pagamento libera', async () => {
    irPara(3)
    expect(await fila()).toBe(403)
    await pagamento('PAYMENT_OVERDUE')
    expect(await fila()).toBe(403)
    await pagamento('PAYMENT_CONFIRMED')
    expect(await fila()).toBe(200)
  })

  it('assinatura removida no Asaas bloqueia a loja', async () => {
    await avisar({ event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_1' } })
    expect(await fila()).toBe(403)
    // E a loja consegue assinar de novo.
    enviados.length = 0
    expect((await pedir('/assinaturas/escolher', await entrar(), { plano: 'pro' })).status).toBe(200)
    expect(enviados.some((e) => e.url.endsWith('/subscriptions'))).toBe(true)
  })

  it('pagamento não desfaz o bloqueio feito pelo administrador', async () => {
    await pagamento('PAYMENT_RECEIVED')
    await ambiente.env.DB.prepare("UPDATE lojas SET status = 'bloqueada', bloqueio_origem = 'admin' WHERE id = ?")
      .bind(LOJA)
      .run()
    await pagamento('PAYMENT_RECEIVED')
    expect(await fila()).toBe(403)
  })
})
