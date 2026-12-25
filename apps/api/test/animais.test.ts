import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

const MARIA = 'b1111111-1111-4111-8111-111111111111'
const TUTOR_LOJA_2 = 'b4444444-4444-4444-8444-444444444444'
const REX = 'c1111111-1111-4111-8111-111111111111'
const ANIMAL_LOJA_2 = 'c4444444-4444-4444-8444-444444444444'

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /animais', () => {
  it('lista os animais da loja da sessão', async () => {
    const res = await app.request('/api/v1/animais', { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const animais = (await res.json()) as { nome: string }[]
    expect(animais).toHaveLength(4)
    expect(animais.some((a) => a.nome === 'Rex')).toBe(true)
  })

  it('filtra por tutor', async () => {
    const res = await app.request(
      `/api/v1/animais?tutorId=${MARIA}`,
      { headers: { cookie } },
      ambiente.env
    )
    const animais = (await res.json()) as { nome: string }[]
    expect(animais.map((a) => a.nome).sort()).toEqual(['Mia', 'Rex'])
  })

  it('ignora o filtro quando o tutor é de outra loja', async () => {
    const res = await app.request(
      `/api/v1/animais?tutorId=${TUTOR_LOJA_2}`,
      { headers: { cookie } },
      ambiente.env
    )
    const animais = (await res.json()) as { nome: string }[]
    expect(animais).toHaveLength(0)
  })
})

describe('GET /animais/:id — ficha', () => {
  it('traz animal, tutor, plaquetas e linha do tempo', async () => {
    const res = await app.request(`/api/v1/animais/${REX}`, { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const ficha = (await res.json()) as {
      animal: { nome: string }
      tutor: { nome: string }
      plaquetas: { status: string; progresso: number }[]
      linhaDoTempo: { natureza: string }[]
    }
    expect(ficha.animal.nome).toBe('Rex')
    expect(ficha.tutor.nome).toBe('Maria Souza')
    expect(ficha.plaquetas).toHaveLength(3)
    expect(ficha.linhaDoTempo).toHaveLength(4)
    expect(ficha.linhaDoTempo.every((e) => e.natureza === 'normal')).toBe(true)

    const aberto = ficha.plaquetas.find((p) => p.status === 'aberto')
    expect(aberto).toBeTruthy()
    expect(aberto?.progresso).toBeGreaterThanOrEqual(0)
    expect(aberto?.progresso).toBeLessThanOrEqual(1)
  })

  it('não encontra animal de outra loja', async () => {
    const res = await app.request(
      `/api/v1/animais/${ANIMAL_LOJA_2}`,
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })
})

describe('POST/PATCH /animais', () => {
  it('recusa tutor que não pertence à loja', async () => {
    const res = await app.request(
      '/api/v1/animais',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ tutorId: TUTOR_LOJA_2, nome: 'Inválido' })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })

  it('cadastra com sexo e atualiza depois', async () => {
    const criar = await app.request(
      '/api/v1/animais',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          tutorId: MARIA,
          nome: 'Bolinha',
          especie: 'cachorro',
          sexo: 'macho',
          porte: 'pequeno'
        })
      },
      ambiente.env
    )
    expect(criar.status).toBe(201)
    const animal = (await criar.json()) as { id: string; sexo?: string; porte?: string }
    expect(animal.sexo).toBe('macho')
    expect(animal.porte).toBe('pequeno')

    const patch = await app.request(
      `/api/v1/animais/${animal.id}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ raca: 'SRD' })
      },
      ambiente.env
    )
    expect(patch.status).toBe(200)
    const atualizado = (await patch.json()) as { raca?: string }
    expect(atualizado.raca).toBe('SRD')
  })
})
