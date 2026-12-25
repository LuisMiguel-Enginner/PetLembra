import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

const MIA = 'c2222222-2222-4222-8222-222222222222'
const THOR = 'c3333333-3333-4333-8333-333333333333'
const LUNA = 'c5555555-5555-4555-8555-555555555555'
const RACAO_PREMIUM = 'd1111111-1111-4111-8111-111111111111'
const VACINA_V10 = 'd2222222-2222-4222-8222-222222222222'
const ANTIPULGAS = 'd4444444-4444-4444-8444-444444444444'
const PRODUTO_LOJA_2 = 'd6666666-6666-4666-8666-666666666666'

interface Ficha {
  plaquetas: {
    produtoId: string
    status: string
    dataCompra: string
    vencimento: string
    dataContato: string
  }[]
  linhaDoTempo: { id: string; natureza: string; eventoOrigemId?: string }[]
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

function postarEvento(corpo: unknown, chave?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json', cookie }
  if (chave) headers['Idempotency-Key'] = chave
  return app.request(
    '/api/v1/eventos',
    { method: 'POST', headers, body: JSON.stringify(corpo) },
    ambiente.env
  )
}

async function fichaDe(id: string): Promise<Ficha> {
  const res = await app.request(`/api/v1/animais/${id}`, { headers: { cookie } }, ambiente.env)
  return (await res.json()) as Ficha
}

describe('POST /eventos — Idempotency-Key', () => {
  it('exige o cabeçalho na criação', async () => {
    const res = await postarEvento({
      animalId: MIA,
      produtoId: ANTIPULGAS,
      tipo: 'aplicacao',
      data: '2026-12-25'
    })
    expect(res.status).toBe(422)
    const corpo = (await res.json()) as { erro: { detalhes: { campos: Record<string, string> } } }
    expect(corpo.erro.detalhes.campos['Idempotency-Key']).toBeTruthy()
  })

  it('não duplica o evento em reenvio com a mesma chave', async () => {
    const antes = (await fichaDe(MIA)).linhaDoTempo.length
    const corpo = { animalId: MIA, produtoId: ANTIPULGAS, tipo: 'aplicacao', data: '2026-12-25' }

    const primeira = await postarEvento(corpo, 'chave-idem-1')
    expect(primeira.status).toBe(201)
    const evento = (await primeira.json()) as { id: string; natureza: string }
    expect(evento.natureza).toBe('normal')

    const segunda = await postarEvento(corpo, 'chave-idem-1')
    expect(segunda.status).toBe(201)
    expect(((await segunda.json()) as { id: string }).id).toBe(evento.id)

    expect((await fichaDe(MIA)).linhaDoTempo.length).toBe(antes + 1)
  })

  it('recusa produto que não é da loja', async () => {
    const res = await postarEvento(
      { animalId: MIA, produtoId: PRODUTO_LOJA_2, tipo: 'compra', data: '2026-12-25' },
      'chave-produto-invalido'
    )
    expect(res.status).toBe(422)
  })

  it('não abre ciclo na primeira compra de ração', async () => {
    const res = await postarEvento(
      { animalId: THOR, produtoId: RACAO_PREMIUM, tipo: 'compra', data: '2026-12-25' },
      'thor-racao-1'
    )
    expect(res.status).toBe(201)
    const plaquetas = (await fichaDe(THOR)).plaquetas.filter((p) => p.produtoId === RACAO_PREMIUM)
    expect(plaquetas).toHaveLength(0)
  })
})

describe('POST /eventos — correção e estorno', () => {
  it('mantém o histórico e encerra o ciclo estornado', async () => {
    const original = await postarEvento(
      { animalId: LUNA, produtoId: VACINA_V10, tipo: 'aplicacao', data: '2026-12-25' },
      'luna-vacina-origem'
    )
    expect(original.status).toBe(201)
    const eventoOriginal = (await original.json()) as { id: string }

    const aposOriginal = await fichaDe(LUNA)
    expect(aposOriginal.linhaDoTempo).toHaveLength(1)
    expect(aposOriginal.plaquetas).toHaveLength(1)
    expect(aposOriginal.plaquetas[0]?.status).toBe('aberto')
    expect(aposOriginal.plaquetas[0]?.vencimento).toBe('2027-12-25')
    expect(aposOriginal.plaquetas[0]?.dataContato).toBe('2027-12-22')

    const correcao = await app.request(
      '/api/v1/eventos/correcao',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          eventoOrigemId: eventoOriginal.id,
          animalId: LUNA,
          produtoId: VACINA_V10,
          tipo: 'aplicacao',
          data: '2026-12-27'
        })
      },
      ambiente.env
    )
    expect(correcao.status).toBe(201)
    const eventoCorrigido = (await correcao.json()) as {
      id: string
      natureza: string
      eventoOrigemId: string
    }
    expect(eventoCorrigido.natureza).toBe('correcao')
    expect(eventoCorrigido.eventoOrigemId).toBe(eventoOriginal.id)

    const aposCorrecao = await fichaDe(LUNA)
    expect(aposCorrecao.linhaDoTempo).toHaveLength(2)
    expect(aposCorrecao.plaquetas).toHaveLength(2)
    const abertos = aposCorrecao.plaquetas.filter((p) => p.status === 'aberto')
    expect(abertos).toHaveLength(1)
    expect(abertos[0]?.dataCompra).toBe('2026-12-27')
    expect(abertos[0]?.vencimento).toBe('2027-12-27')

    const estorno = await app.request(
      '/api/v1/eventos/estorno',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ eventoOrigemId: eventoCorrigido.id, motivo: 'Registro em duplicidade' })
      },
      ambiente.env
    )
    expect(estorno.status).toBe(201)
    const eventoEstorno = (await estorno.json()) as { natureza: string; eventoOrigemId: string }
    expect(eventoEstorno.natureza).toBe('estorno')
    expect(eventoEstorno.eventoOrigemId).toBe(eventoCorrigido.id)

    const aposEstorno = await fichaDe(LUNA)
    expect(aposEstorno.linhaDoTempo).toHaveLength(3)
    expect(aposEstorno.plaquetas).toHaveLength(2)
    expect(aposEstorno.plaquetas.every((p) => p.status === 'encerrado')).toBe(true)
  })

  it('não corrige evento inexistente', async () => {
    const res = await app.request(
      '/api/v1/eventos/correcao',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          eventoOrigemId: '00000000-0000-4000-8000-000000000000',
          animalId: LUNA,
          produtoId: VACINA_V10,
          tipo: 'aplicacao',
          data: '2026-12-25'
        })
      },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })
})
