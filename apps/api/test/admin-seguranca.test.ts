import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { gerarCodigoTotp } from '../src/lib/totp'
import {
  ADMIN_PLATAFORMA,
  criarAmbiente,
  entrarComo,
  type Ambiente
} from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookieAdmin: string

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookieAdmin = await entrarComo(app, ambiente.env, ADMIN_PLATAFORMA)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('MFA e sessões do administrador', () => {
  it('obriga a configurar TOTP e passa a exigir o código no login', async () => {
    const iniciar = await app.request(
      '/api/v1/plataforma/seguranca/totp/iniciar',
      { method: 'POST', headers: { cookie: cookieAdmin } },
      ambiente.env
    )
    expect(iniciar.status).toBe(200)
    const { segredo } = (await iniciar.json()) as { segredo: string }

    const codigo = await gerarCodigoTotp(segredo)
    const confirmar = await app.request(
      '/api/v1/plataforma/seguranca/totp/confirmar',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieAdmin },
        body: JSON.stringify({ codigo })
      },
      ambiente.env
    )
    expect(confirmar.status).toBe(200)

    const semCodigo = await app.request(
      '/api/v1/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: ADMIN_PLATAFORMA, senha: 'petlembra123' })
      },
      ambiente.env
    )
    expect(semCodigo.status).toBe(401)

    const loginComCodigo = await app.request(
      '/api/v1/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: ADMIN_PLATAFORMA,
          senha: 'petlembra123',
          codigoMfa: await gerarCodigoTotp(segredo)
        })
      },
      ambiente.env
    )
    expect(loginComCodigo.status).toBe(200)
    const cookieNovo = loginComCodigo.headers.get('set-cookie')?.split(';')[0]
    expect(cookieNovo).toBeTruthy()

    const sessoes = await app.request(
      '/api/v1/plataforma/sessoes',
      { headers: { cookie: cookieAdmin } },
      ambiente.env
    )
    const listagem = (await sessoes.json()) as {
      atual: string
      sessoes: { id: string }[]
    }
    const outra = listagem.sessoes.find((sessao) => sessao.id !== listagem.atual)
    expect(outra).toBeTruthy()

    const revogar = await app.request(
      `/api/v1/plataforma/sessoes/${outra!.id}/revogar`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieAdmin },
        body: JSON.stringify({
          senha: 'petlembra123',
          codigoMfa: await gerarCodigoTotp(segredo)
        })
      },
      ambiente.env
    )
    expect(revogar.status).toBe(200)

    const sessaoRevogada = await app.request(
      '/api/v1/auth/sessao',
      { headers: { cookie: cookieNovo! } },
      ambiente.env
    )
    expect(sessaoRevogada.status).toBe(401)
  })
})
