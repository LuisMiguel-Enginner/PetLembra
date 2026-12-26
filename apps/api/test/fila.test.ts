import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import {
  criarAmbiente,
  DONO_AMIGO_FIEL,
  DONO_BOI_FORTE,
  entrarComo,
  LOJA_AMIGO_FIEL,
  LOJA_BOI_FORTE,
  type Ambiente
} from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string
let cookieBoi: string

interface RespostaFila {
  itens: {
    animal: { nome: string; lojaId: string }
    tutor: { nome: string }
    produto: { nome: string }
    estadoPlaqueta: string
    dataContato: string
  }[]
  regua: { dias: { data: string; quantidade: number }[] }
  total: number
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
  cookieBoi = await entrarComo(app, ambiente.env, DONO_BOI_FORTE)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /fila', () => {
  it('traz as plaquetas vencidas, atrasadas primeiro', async () => {
    const res = await app.request(
      '/api/v1/fila?data=2026-12-25',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const fila = (await res.json()) as RespostaFila
    expect(fila.total).toBe(2)
    expect(fila.itens.map((i) => i.animal.nome)).toEqual(['Rex', 'Thor'])
    expect(fila.itens[0]?.dataContato).toBe('2026-12-20')
    expect(fila.itens[1]?.dataContato).toBe('2026-12-21')
    expect(fila.itens.every((i) => i.estadoPlaqueta === 'atrasado')).toBe(true)
  })

  it('inclui os próximos dias quando a data avança', async () => {
    const res = await app.request(
      '/api/v1/fila?data=2027-01-10',
      { headers: { cookie } },
      ambiente.env
    )
    const fila = (await res.json()) as RespostaFila
    expect(fila.itens.map((i) => i.animal.nome)).toEqual(['Rex', 'Thor', 'Mia'])
  })

  it('monta a régua da semana (segunda a domingo) com as contagens', async () => {
    const res = await app.request(
      '/api/v1/fila?data=2026-12-25',
      { headers: { cookie } },
      ambiente.env
    )
    const fila = (await res.json()) as RespostaFila
    expect(fila.regua.dias).toHaveLength(7)
    expect(fila.regua.dias[0]?.data).toBe('2026-12-21')
    expect(fila.regua.dias[6]?.data).toBe('2026-12-27')
    expect(fila.regua.dias[0]?.quantidade).toBe(1)
    expect(fila.regua.dias.slice(1).every((d) => d.quantidade === 0)).toBe(true)
  })

  it('não mistura itens de lojas diferentes', async () => {
    const boi = await app.request(
      '/api/v1/fila?data=2026-12-25',
      { headers: { cookie: cookieBoi } },
      ambiente.env
    )
    const filaBoi = (await boi.json()) as RespostaFila
    expect(filaBoi.itens.every((i) => i.animal.lojaId === LOJA_BOI_FORTE)).toBe(true)
    expect(filaBoi.itens.some((i) => i.animal.nome === 'Rex')).toBe(false)

    const amigo = await app.request(
      '/api/v1/fila?data=2026-12-25',
      { headers: { cookie } },
      ambiente.env
    )
    const filaAmigo = (await amigo.json()) as RespostaFila
    expect(filaAmigo.itens.every((i) => i.animal.lojaId === LOJA_AMIGO_FIEL)).toBe(true)
  })

  it('exige sessão', async () => {
    const res = await app.request('/api/v1/fila', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})

describe('GET /fila/calendario', () => {
  it('recusa quem não está logado', async () => {
    const res = await app.request('/api/v1/fila/calendario', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})
