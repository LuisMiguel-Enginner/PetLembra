import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /modelos-mensagem', () => {
  it('lista os modelos da loja, com o padrão primeiro', async () => {
    const res = await app.request('/api/v1/modelos-mensagem', { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const modelos = (await res.json()) as { nome: string; padrao: boolean }[]
    expect(modelos).toHaveLength(2)
    expect(modelos[0]?.padrao).toBe(true)
  })
})

describe('POST /modelos-mensagem', () => {
  it('cria um modelo de mensagem', async () => {
    const res = await app.request(
      '/api/v1/modelos-mensagem',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Novo modelo', canal: 'whatsapp', corpo: 'Olá {{tutor}}!' })
      },
      ambiente.env
    )
    expect(res.status).toBe(201)
    const modelo = (await res.json()) as { canal: string; padrao: boolean; corpo: string }
    expect(modelo.canal).toBe('whatsapp')
    expect(modelo.padrao).toBe(false)
    expect(modelo.corpo).toBe('Olá {{tutor}}!')
  })

  it('recusa canal inválido', async () => {
    const res = await app.request(
      '/api/v1/modelos-mensagem',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ nome: 'Canal ruim', canal: 'telegram', corpo: 'oi' })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})
