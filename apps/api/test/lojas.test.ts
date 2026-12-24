import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import {
  criarAmbiente,
  DONO_AMIGO_FIEL,
  entrarComo,
  LOJA_AMIGO_FIEL,
  type Ambiente
} from './ajuda/ambiente'

let ambiente: Ambiente
let cookie: string
const app = createApp()

// Cabeçalho mínimo de um PNG (a validação olha os primeiros bytes).
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET/PATCH /lojas/atual', () => {
  it('devolve a loja da sessão', async () => {
    const res = await app.request('/api/v1/lojas/atual', { headers: { cookie } }, ambiente.env)
    expect(res.status).toBe(200)
    const loja = (await res.json()) as { id: string; nome: string; antecedenciaDias: number }
    expect(loja.id).toBe(LOJA_AMIGO_FIEL)
    expect(loja.nome).toBe('Pet Shop Amigo Fiel')
  })

  it('atualiza dados, cores e antecedência e persiste', async () => {
    const res = await app.request(
      '/api/v1/lojas/atual',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ antecedenciaDias: 7, corAcao: '#ff0000', nome: 'Amigo Fiel Centro' })
      },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const loja = (await res.json()) as { antecedenciaDias: number; corAcao: string; nome: string }
    expect(loja.antecedenciaDias).toBe(7)
    expect(loja.corAcao).toBe('#ff0000')
    expect(loja.nome).toBe('Amigo Fiel Centro')

    const conferencia = await app.request(
      '/api/v1/lojas/atual',
      { headers: { cookie } },
      ambiente.env
    )
    const gravada = (await conferencia.json()) as { antecedenciaDias: number }
    expect(gravada.antecedenciaDias).toBe(7)
  })

  it('rejeita antecedência fora do intervalo com erro por campo', async () => {
    const res = await app.request(
      '/api/v1/lojas/atual',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ antecedenciaDias: 99 })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
    const corpo = (await res.json()) as { erro: { detalhes: { campos: Record<string, string> } } }
    expect(corpo.erro.detalhes.campos.antecedenciaDias).toBeTruthy()
  })
})

describe('Logo da loja (R2)', () => {
  it('recusa formato não suportado', async () => {
    const formulario = new FormData()
    formulario.set('logo', new File([new Uint8Array([1, 2, 3, 4])], 'x.txt', { type: 'text/plain' }))
    const res = await app.request(
      '/api/v1/lojas/atual/logo',
      { method: 'POST', headers: { cookie }, body: formulario },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })

  it('recusa arquivo acima de 2 MB', async () => {
    const grande = new Uint8Array(2 * 1024 * 1024 + 1)
    grande.set(PNG)
    const formulario = new FormData()
    formulario.set('logo', new File([grande], 'grande.png', { type: 'image/png' }))
    const res = await app.request(
      '/api/v1/lojas/atual/logo',
      { method: 'POST', headers: { cookie }, body: formulario },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })

  it('grava o PNG, atualiza logoUrl e serve pela rota pública', async () => {
    const formulario = new FormData()
    formulario.set('logo', new File([PNG], 'logo.png', { type: 'image/png' }))
    const enviar = await app.request(
      '/api/v1/lojas/atual/logo',
      { method: 'POST', headers: { cookie }, body: formulario },
      ambiente.env
    )
    expect(enviar.status).toBe(201)
    const corpo = (await enviar.json()) as { logoUrl: string }
    expect(corpo.logoUrl).toContain('/api/v1/lojas/atual/logo')

    const baixar = await app.request(
      '/api/v1/lojas/atual/logo',
      { headers: { cookie } },
      ambiente.env
    )
    expect(baixar.status).toBe(200)
    expect(baixar.headers.get('content-type')).toBe('image/png')
    const bytes = new Uint8Array(await baixar.arrayBuffer())
    expect(bytes[0]).toBe(0x89)
    expect(bytes.length).toBe(PNG.length)

    const loja = await app.request('/api/v1/lojas/atual', { headers: { cookie } }, ambiente.env)
    expect(((await loja.json()) as { logoUrl?: string }).logoUrl).toBe(corpo.logoUrl)
  })
})

describe('Equipe (/usuarios)', () => {
  it('lista a equipe e cria convite com validade', async () => {
    const lista = await app.request('/api/v1/usuarios', { headers: { cookie } }, ambiente.env)
    expect(lista.status).toBe(200)
    const usuarios = (await lista.json()) as { email: string }[]
    expect(usuarios.some((u) => u.email === DONO_AMIGO_FIEL)).toBe(true)

    const criar = await app.request(
      '/api/v1/usuarios/convites',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ email: 'equipe@amigofiel.com.br', perfil: 'atendente' })
      },
      ambiente.env
    )
    expect(criar.status).toBe(201)
    const criado = (await criar.json()) as { convite: { expiraEm: string }; link: string }
    expect(new Date(criado.convite.expiraEm).getTime()).toBeGreaterThan(Date.now())
    expect(criado.link).toContain('token=')
  })

  it('rejeita convite para e-mail já cadastrado', async () => {
    const res = await app.request(
      '/api/v1/usuarios/convites',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ email: DONO_AMIGO_FIEL, perfil: 'atendente' })
      },
      ambiente.env
    )
    expect(res.status).toBe(409)
  })
})
