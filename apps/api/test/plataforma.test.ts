import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import {
  ADMIN_PLATAFORMA,
  criarAmbiente,
  DONO_AMIGO_FIEL,
  entrarComo,
  LOJA_AMIGO_FIEL,
  type Ambiente
} from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookieAdmin: string
let cookieDono: string

interface RespostaLista {
  lojas: {
    id: string
    nome: string
    emailDono: string | null
    status: string
    assinatura: string | null
    usuariosAtivos: number
    animaisAtivos: number
  }[]
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookieAdmin = await entrarComo(app, ambiente.env, ADMIN_PLATAFORMA)
  cookieDono = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /plataforma/lojas', () => {
  it('lista as lojas com o status da assinatura mais recente', async () => {
    const res = await app.request(
      '/api/v1/plataforma/lojas',
      { headers: { cookie: cookieAdmin } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const { lojas } = (await res.json()) as RespostaLista
    expect(lojas).toHaveLength(2)

    const amigo = lojas.find((loja) => loja.id === LOJA_AMIGO_FIEL)
    expect(amigo?.assinatura).toBe('teste')
    expect(amigo?.emailDono).toBe(DONO_AMIGO_FIEL)
    expect(amigo?.usuariosAtivos).toBe(1)
    expect(amigo?.animaisAtivos).toBe(4)
    // A outra loja não tem assinatura no seed.
    const outra = lojas.find((loja) => loja.id !== LOJA_AMIGO_FIEL)
    expect(outra?.assinatura).toBeNull()
  })

  it('exige sessão de administrador (dono recebe 401)', async () => {
    const res = await app.request(
      '/api/v1/plataforma/lojas',
      { headers: { cookie: cookieDono } },
      ambiente.env
    )
    expect(res.status).toBe(401)
  })

  it('exige autenticação quando não há sessão', async () => {
    const res = await app.request('/api/v1/plataforma/lojas', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})

describe('POST /plataforma/lojas/:id/bloquear e /desbloquear', () => {
  it('bloqueia a loja e impede o acesso dos usuários dela', async () => {
    const bloquear = await app.request(
      `/api/v1/plataforma/lojas/${LOJA_AMIGO_FIEL}/bloquear`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieAdmin },
        body: JSON.stringify({ motivo: 'Pagamento em atraso' })
      },
      ambiente.env
    )
    expect(bloquear.status).toBe(200)

    const loja = await ambiente.db
      .prepare('SELECT status FROM lojas WHERE id = ?')
      .bind(LOJA_AMIGO_FIEL)
      .first<{ status: string }>()
    expect(loja?.status).toBe('bloqueada')

    // O dono da loja bloqueada já não acessa as rotas de negócio.
    const negocio = await app.request(
      '/api/v1/relatorios/resumo',
      { headers: { cookie: cookieDono } },
      ambiente.env
    )
    expect(negocio.status).toBe(403)
  })

  it('reativa a loja', async () => {
    const desbloquear = await app.request(
      `/api/v1/plataforma/lojas/${LOJA_AMIGO_FIEL}/desbloquear`,
      { method: 'POST', headers: { 'content-type': 'application/json', cookie: cookieAdmin } },
      ambiente.env
    )
    expect(desbloquear.status).toBe(200)

    const loja = await ambiente.db
      .prepare('SELECT status FROM lojas WHERE id = ?')
      .bind(LOJA_AMIGO_FIEL)
      .first<{ status: string }>()
    expect(loja?.status).toBe('ativa')
  })

  it('404 ao bloquear loja inexistente', async () => {
    const res = await app.request(
      '/api/v1/plataforma/lojas/00000000-0000-4000-8000-000000000000/bloquear',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieAdmin },
        body: '{}'
      },
      ambiente.env
    )
    expect(res.status).toBe(404)
  })
})
