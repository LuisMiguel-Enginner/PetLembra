import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

interface ListaTutores {
  itens: { id: string; nome: string; telefone: string; consentimento: boolean }[]
  total: number
  pagina: number
  porPagina: number
  totalPaginas: number
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /tutores', () => {
  it('lista de forma paginada com o total da loja', async () => {
    const res = await app.request('/api/v1/tutores', { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const corpo = (await res.json()) as ListaTutores
    expect(corpo.total).toBe(3)
    expect(corpo.itens).toHaveLength(3)
    expect(corpo.pagina).toBe(1)
    expect(corpo.porPagina).toBe(20)
    expect(corpo.totalPaginas).toBe(1)
  })

  it('busca por parte do nome', async () => {
    const res = await app.request(
      '/api/v1/tutores?termo=Maria',
      { headers: { cookie } },
      ambiente.env
    )
    const corpo = (await res.json()) as ListaTutores
    expect(corpo.total).toBe(1)
    expect(corpo.itens[0]?.nome).toBe('Maria Souza')
  })

  it('busca por parte do telefone', async () => {
    const res = await app.request(
      '/api/v1/tutores?termo=90003',
      { headers: { cookie } },
      ambiente.env
    )
    const corpo = (await res.json()) as ListaTutores
    expect(corpo.total).toBe(1)
    expect(corpo.itens[0]?.nome).toBe('Ana Lima')
  })

  it('respeita a segunda página', async () => {
    const res = await app.request(
      '/api/v1/tutores?pagina=2&porPagina=2',
      { headers: { cookie } },
      ambiente.env
    )
    const corpo = (await res.json()) as ListaTutores
    expect(corpo.total).toBe(3)
    expect(corpo.itens).toHaveLength(1)
    expect(corpo.totalPaginas).toBe(2)
  })

  it('recusa mais de 100 itens por página', async () => {
    const res = await app.request(
      '/api/v1/tutores?porPagina=101',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })

  it('exige sessão', async () => {
    const res = await app.request('/api/v1/tutores', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})

describe('POST /tutores', () => {
  it('grava o consentimento com a data quando autorizado', async () => {
    const res = await app.request(
      '/api/v1/tutores',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          nome: 'Novo Tutor',
          telefone: '(11) 98888-7777',
          consentimento: true
        })
      },
      ambiente.env
    )
    expect(res.status).toBe(201)
    const tutor = (await res.json()) as {
      telefone: string
      consentimento: boolean
      consentimentoEm?: string
    }
    expect(tutor.telefone).toBe('+5511988887777')
    expect(tutor.consentimento).toBe(true)
    expect(tutor.consentimentoEm).toBeTruthy()
  })

  it('cadastra sem consentimento por padrão', async () => {
    const res = await app.request(
      '/api/v1/tutores',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Sem Consentimento', telefone: '11988880000' })
      },
      ambiente.env
    )
    expect(res.status).toBe(201)
    const tutor = (await res.json()) as { consentimento: boolean; consentimentoEm?: string }
    expect(tutor.consentimento).toBe(false)
    expect(tutor.consentimentoEm).toBeUndefined()
  })

  it('recusa telefone inválido', async () => {
    const res = await app.request(
      '/api/v1/tutores',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Telefone Ruim', telefone: '123' })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})

describe('PATCH /tutores/:id', () => {
  it('atualiza o consentimento e registra a data', async () => {
    const criado = await app.request(
      '/api/v1/tutores',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Vai Consentir', telefone: '11977770000' })
      },
      ambiente.env
    )
    const { id } = (await criado.json()) as { id: string }

    const res = await app.request(
      `/api/v1/tutores/${id}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ consentimento: true })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const tutor = (await res.json()) as { consentimento: boolean; consentimentoEm?: string }
    expect(tutor.consentimento).toBe(true)
    expect(tutor.consentimentoEm).toBeTruthy()
  })

  it('não encontra tutor de outra loja', async () => {
    const res = await app.request(
      '/api/v1/tutores/b4444444-4444-4444-8444-444444444444',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })
})
