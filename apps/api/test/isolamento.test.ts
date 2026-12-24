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
let cookieAtendente: string

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])

/** Extrai o token de um link `<APP_URL>/convite?token=...`. */
function tokenDoLink(link: string): string {
  const token = new URL(link).searchParams.get('token')
  if (!token) throw new Error(`Link sem token: ${link}`)
  return token
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookieAmigo = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
  cookieBoi = await entrarComo(app, ambiente.env, DONO_BOI_FORTE)

  // Cria um atendente na loja Amigo Fiel para provar as restrições de perfil.
  const convite = await app.request(
    '/api/v1/usuarios/convites',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieAmigo },
      body: JSON.stringify({ email: 'atendente.b5@amigofiel.com.br', perfil: 'atendente' })
    },
    ambiente.env
  )
  const criado = (await convite.json()) as { link: string }
  const aceite = await app.request(
    '/api/v1/auth/convite',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        token: tokenDoLink(criado.link),
        nome: 'Atendente B5',
        senha: 'senha12345'
      })
    },
    ambiente.env
  )
  if (aceite.status !== 201) throw new Error(`Falha ao criar atendente: ${aceite.status}`)
  cookieAtendente = await entrarComo(app, ambiente.env, 'atendente.b5@amigofiel.com.br', 'senha12345')
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('Sem sessão: 401 em todas as rotas protegidas', () => {
  const rotas: Array<[string, string]> = [
    ['GET', '/api/v1/auth/sessao'],
    ['GET', '/api/v1/lojas/atual'],
    ['PATCH', '/api/v1/lojas/atual'],
    ['GET', '/api/v1/lojas/atual/logo'],
    ['GET', '/api/v1/usuarios'],
    ['GET', '/api/v1/usuarios/convites'],
    ['POST', '/api/v1/usuarios/convites']
  ]

  for (const [metodo, rota] of rotas) {
    it(`${metodo} ${rota} responde 401`, async () => {
      const res = await app.request(rota, { method: metodo }, ambiente.env)
      expect(res.status).toBe(401)
      const corpo = (await res.json()) as { erro: { codigo: string } }
      expect(corpo.erro.codigo).toBe('NAO_AUTENTICADO')
    })
  }
})

describe('Atendente: 403 nas rotas restritas ao dono', () => {
  it('não altera dados nem equipe da loja', async () => {
    const patch = await app.request(
      '/api/v1/lojas/atual',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: cookieAtendente },
        body: JSON.stringify({ antecedenciaDias: 2 })
      },
      ambiente.env
    )
    expect(patch.status).toBe(403)

    const lista = await app.request(
      '/api/v1/usuarios',
      { headers: { cookie: cookieAtendente } },
      ambiente.env
    )
    expect(lista.status).toBe(403)

    const convite = await app.request(
      '/api/v1/usuarios/convites',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieAtendente },
        body: JSON.stringify({ email: 'qualquer@x.com', perfil: 'atendente' })
      },
      ambiente.env
    )
    expect(convite.status).toBe(403)
  })

  it('ainda lê a própria loja e a própria sessão', async () => {
    const loja = await app.request(
      '/api/v1/lojas/atual',
      { headers: { cookie: cookieAtendente } },
      ambiente.env
    )
    expect(loja.status).toBe(200)

    const sessao = await app.request(
      '/api/v1/auth/sessao',
      { headers: { cookie: cookieAtendente } },
      ambiente.env
    )
    expect(sessao.status).toBe(200)
    expect(((await sessao.json()) as { usuario: { perfil: string } }).usuario.perfil).toBe('atendente')
  })
})

describe('Isolamento entre duas lojas', () => {
  it('cada loja lê apenas a própria equipe', async () => {
    const amigos = (await (
      await app.request('/api/v1/usuarios', { headers: { cookie: cookieAmigo } }, ambiente.env)
    ).json()) as { email: string }[]
    const bois = (await (
      await app.request('/api/v1/usuarios', { headers: { cookie: cookieBoi } }, ambiente.env)
    ).json()) as { email: string }[]

    expect(amigos.map((u) => u.email)).toContain(DONO_AMIGO_FIEL)
    expect(amigos.map((u) => u.email)).not.toContain(DONO_BOI_FORTE)
    expect(bois.map((u) => u.email)).toContain(DONO_BOI_FORTE)
    expect(bois.map((u) => u.email)).not.toContain(DONO_AMIGO_FIEL)
  })

  it('a escrita em uma loja não afeta a outra', async () => {
    const patch = await app.request(
      '/api/v1/lojas/atual',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', cookie: cookieAmigo },
        body: JSON.stringify({ antecedenciaDias: 10 })
      },
      ambiente.env
    )
    expect(patch.status).toBe(200)

    const lojaBoi = await app.request(
      '/api/v1/lojas/atual',
      { headers: { cookie: cookieBoi } },
      ambiente.env
    )
    expect(((await lojaBoi.json()) as { antecedenciaDias: number }).antecedenciaDias).toBe(5)
  })

  it('o logo de uma loja não é servido para a outra', async () => {
    const formulario = new FormData()
    formulario.set('logo', new File([PNG], 'logo.png', { type: 'image/png' }))
    const enviar = await app.request(
      '/api/v1/lojas/atual/logo',
      { method: 'POST', headers: { cookie: cookieAmigo }, body: formulario },
      ambiente.env
    )
    expect(enviar.status).toBe(201)

    const daOutra = await app.request(
      '/api/v1/lojas/atual/logo',
      { headers: { cookie: cookieBoi } },
      ambiente.env
    )
    expect(daOutra.status).toBe(404)
  })
})
