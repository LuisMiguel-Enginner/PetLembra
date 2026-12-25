import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

const RACAO_PREMIUM = 'd1111111-1111-4111-8111-111111111111'

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /produtos', () => {
  it('lista o catálogo da loja', async () => {
    const res = await app.request('/api/v1/produtos', { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const produtos = (await res.json()) as { nome: string; tipo: string }[]
    expect(produtos).toHaveLength(5)
    expect(produtos.some((p) => p.nome === 'Ração Premium Adulto 15kg')).toBe(true)
  })
})

describe('POST /produtos', () => {
  it('cadastra um produto padrao', async () => {
    const res = await app.request(
      '/api/v1/produtos',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Shampoo Hipoalergênico', tipo: 'padrao', duracaoDias: 45 })
      },
      ambiente.env
    )
    expect(res.status).toBe(201)
    const produto = (await res.json()) as { tipo: string; duracaoDias: number; ativo: boolean }
    expect(produto.tipo).toBe('padrao')
    expect(produto.duracaoDias).toBe(45)
    expect(produto.ativo).toBe(true)
  })

  it('recusa duração fora de 1..3650', async () => {
    const zero = await app.request(
      '/api/v1/produtos',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Zero', tipo: 'padrao', duracaoDias: 0 })
      },
      ambiente.env
    )
    expect(zero.status).toBe(422)

    const grande = await app.request(
      '/api/v1/produtos',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Grande', tipo: 'padrao', duracaoDias: 3651 })
      },
      ambiente.env
    )
    expect(grande.status).toBe(422)
  })

  it('recusa tipo de produto inválido', async () => {
    const res = await app.request(
      '/api/v1/produtos',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Tipo Ruim', tipo: 'outro', duracaoDias: 30 })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})

describe('PATCH /produtos/:id', () => {
  it('desativa um produto', async () => {
    const res = await app.request(
      `/api/v1/produtos/${RACAO_PREMIUM}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ ativo: false })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const produto = (await res.json()) as { ativo: boolean; duracaoDias: number }
    expect(produto.ativo).toBe(false)
    expect(produto.duracaoDias).toBe(30)
  })

  it('ajusta a duração', async () => {
    const res = await app.request(
      `/api/v1/produtos/${RACAO_PREMIUM}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ duracaoDias: 28 })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    expect(((await res.json()) as { duracaoDias: number }).duracaoDias).toBe(28)
  })
})
