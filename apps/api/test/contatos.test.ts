import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'
import { hojeSaoPaulo, somarDias } from '../src/lib/datas'

const app = createApp()
let ambiente: Ambiente
let cookie: string

const REX = 'c1111111-1111-4111-8111-111111111111'
const CICLO_REX = 'f0000004-0000-4000-8000-000000000004'
const CICLO_MIA = 'f0000006-0000-4000-8000-000000000006'
const CICLO_THOR = 'f0000007-0000-4000-8000-000000000007'
const CICLO_LOJA_2 = 'f0000008-0000-4000-8000-000000000008'

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

function postarContato(corpo: unknown) {
  return app.request(
    '/api/v1/contatos',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(corpo)
    },
    ambiente.env
  )
}

describe('POST /contatos/whatsapp', () => {
  it('monta o link wa.me com o telefone normalizado', async () => {
    const mensagem = 'Olá, tudo bem?'
    const res = await app.request(
      '/api/v1/contatos/whatsapp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ telefone: '11999990001', mensagem })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const { link } = (await res.json()) as { link: string }
    expect(link).toBe(`https://wa.me/5511999990001?text=${encodeURIComponent(mensagem)}`)
  })
})

describe('GET /contatos', () => {
  it('devolve o histórico do ciclo', async () => {
    const res = await app.request(
      `/api/v1/contatos?cicloId=${CICLO_THOR}`,
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const contatos = (await res.json()) as { resultado: string; tentativa: number }[]
    expect(contatos).toHaveLength(1)
    expect(contatos[0]?.resultado).toBe('sem_resposta')
  })

  it('não encontra ciclo de outra loja', async () => {
    const res = await app.request(
      `/api/v1/contatos?cicloId=${CICLO_LOJA_2}`,
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })
})

describe('POST /contatos — adiar', () => {
  it('empurra a data de contato do ciclo', async () => {
    const res = await postarContato({ cicloId: CICLO_REX, resultado: 'adiado', adiadoDias: 3 })
    expect(res.status).toBe(201)
    const contato = (await res.json()) as { tentativa: number; dataContato: string }
    expect(contato.tentativa).toBe(1)
    expect(contato.dataContato).toBe(hojeSaoPaulo())

    const ficha = await app.request(`/api/v1/animais/${REX}`, { headers: { cookie } }, ambiente.env)
    const corpo = (await ficha.json()) as {
      plaquetas: { status: string; dataContato: string }[]
    }
    const aberto = corpo.plaquetas.find((p) => p.status === 'aberto')
    expect(aberto?.dataContato).toBe(somarDias(hojeSaoPaulo(), 3))
  })
})

describe('POST /contatos — parar', () => {
  it('encerra o ciclo e bloqueia novos contatos', async () => {
    const res = await postarContato({ cicloId: CICLO_THOR, resultado: 'parar' })
    expect(res.status).toBe(201)

    const repetido = await postarContato({ cicloId: CICLO_THOR, resultado: 'respondeu' })
    expect(repetido.status).toBe(409)
    const erro = (await repetido.json()) as { erro: { codigo: string } }
    expect(erro.erro.codigo).toBe('CICLO_ENCERRADO')
  })
})

describe('POST /contatos — três tentativas sem resposta', () => {
  it('tira o ciclo da fila após o limite de tentativas', async () => {
    for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
      const res = await postarContato({ cicloId: CICLO_MIA, resultado: 'sem_resposta' })
      expect(res.status).toBe(201)
    }
    const quarta = await postarContato({ cicloId: CICLO_MIA, resultado: 'sem_resposta' })
    expect(quarta.status).toBe(409)
  })
})

describe('POST /contatos com "comprou"', () => {
  it('registra a compra, encerra o ciclo e agenda o próximo', async () => {
    const res = await postarContato({ cicloId: CICLO_REX, resultado: 'comprou' })
    expect(res.status).toBe(201)

    const { results } = await ambiente.env.DB.prepare(
      `SELECT n.status, n.data_compra, n.data_contato FROM ciclos a
         JOIN ciclos n ON n.animal_id = a.animal_id AND n.produto_id = a.produto_id
        WHERE a.id = ? AND n.status = 'aberto'`
    )
      .bind(CICLO_REX)
      .all<{ data_compra: string; data_contato: string }>()
    expect(results).toHaveLength(1)
    expect(results[0]?.data_compra).toBe(hojeSaoPaulo())
    expect(results[0]!.data_contato > hojeSaoPaulo()).toBe(true)

    // Repetir o clique não registra duas compras.

    expect((await postarContato({ cicloId: CICLO_REX, resultado: 'comprou' })).status).toBe(409)

    // Desfazer devolve o ciclo antigo à fila e fecha o novo.
    const { id } = (await res.json()) as { id: string }
    const desfazer = await app.request(
      `/api/v1/contatos/${id}/desfazer`,
      { method: 'POST', headers: { cookie } },
      ambiente.env
    )
    expect(desfazer.status).toBe(204)
    const abertos = await ambiente.env.DB.prepare(
      `SELECT n.id FROM ciclos a
         JOIN ciclos n ON n.animal_id = a.animal_id AND n.produto_id = a.produto_id
        WHERE a.id = ? AND n.status = 'aberto'`
    )
      .bind(CICLO_REX)
      .all<{ id: string }>()
    expect(abertos.results.map((ciclo) => ciclo.id)).toEqual([CICLO_REX])
  })
})
