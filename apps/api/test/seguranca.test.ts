import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const envBase = {
  ENVIRONMENT: 'test',
  API_VERSION: 'v1',
  APP_URL: 'http://localhost:3000'
} as unknown as Env

const APP = 'http://localhost:3000'
const MALICIOSO = 'https://malicioso.example'

describe('Cabeçalhos de segurança', () => {
  it('aplica os cabeçalhos básicos em toda resposta', async () => {
    const app = createApp()
    const res = await app.request('/api/v1/saude', undefined, envBase)

    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('permissions-policy')).toContain('geolocation=()')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('só envia HSTS em produção', async () => {
    const app = createApp()
    const producao = { ...envBase, ENVIRONMENT: 'production' } as unknown as Env

    const emProducao = await app.request('/api/v1/saude', undefined, producao)
    expect(emProducao.headers.get('strict-transport-security')).toContain('max-age=')

    const emTeste = await app.request('/api/v1/saude', undefined, envBase)
    expect(emTeste.headers.get('strict-transport-security')).toBeNull()
  })
})

describe('CORS restrito', () => {
  it('libera credenciais apenas para a origem do app', async () => {
    const app = createApp()
    const res = await app.request(
      '/api/v1/saude',
      {
        method: 'OPTIONS',
        headers: { origin: APP, 'access-control-request-method': 'POST' }
      },
      envBase
    )

    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-origin')).toBe(APP)
    expect(res.headers.get('access-control-allow-credentials')).toBe('true')
    expect(res.headers.get('access-control-allow-methods')).toContain('POST')
  })

  it('não devolve permissão para origem desconhecida', async () => {
    const app = createApp()
    const res = await app.request(
      '/api/v1/saude',
      { method: 'OPTIONS', headers: { origin: MALICIOSO } },
      envBase
    )

    expect(res.headers.get('access-control-allow-origin')).toBeNull()
    expect(res.headers.get('vary')).toContain('Origin')
  })
})

describe('Proteção contra CSRF', () => {
  it('recusa escrita com origem desconhecida', async () => {
    const app = createApp()
    const res = await app.request(
      '/api/v1/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: MALICIOSO },
        body: JSON.stringify({ email: 'x@x.com', senha: 'segredo123' })
      },
      envBase
    )

    expect(res.status).toBe(403)
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('ORIGEM_NAO_PERMITIDA')
  })

  it('aceita escrita com a origem do app', async () => {
    const app = createApp()
    const res = await app.request(
      '/api/v1/auth/login',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: APP },
        body: JSON.stringify({ email: 'x@x.com', senha: 'segredo123' })
      },
      envBase
    )

    expect(res.status).not.toBe(403)
  })
})

describe('Limite de requisições', () => {
  it('não deixa consultas de sessão consumirem o limite de login', async () => {
    const app = createApp()
    const headers = { 'cf-connecting-ip': '203.0.113.8' }

    for (let i = 0; i < 11; i += 1) {
      const res = await app.request('/api/v1/auth/sessao', { headers }, envBase)
      expect(res.status).not.toBe(429)
    }
  })

  it('bloqueia o acesso após exceder o limite por IP', async () => {
    const app = createApp()
    const headers = { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' }

    for (let i = 0; i < 10; i += 1) {
      const res = await app.request('/api/v1/auth/login', { method: 'POST', headers, body: '{}' }, envBase)
      expect(res.status).not.toBe(429)
    }

    const bloqueado = await app.request(
      '/api/v1/auth/login',
      { method: 'POST', headers, body: '{}' },
      envBase
    )
    expect(bloqueado.status).toBe(429)
    expect(Number(bloqueado.headers.get('retry-after'))).toBeGreaterThan(0)
    const corpo = (await bloqueado.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('MUITAS_REQUISICOES')
  })

  it('não afeta outro IP', async () => {
    const app = createApp()
    const base = { 'content-type': 'application/json' }

    for (let i = 0; i < 11; i += 1) {
      await app.request(
        '/api/v1/auth/login',
        { method: 'POST', headers: { ...base, 'cf-connecting-ip': '203.0.113.20' }, body: '{}' },
        envBase
      )
    }

    const outro = await app.request(
      '/api/v1/auth/login',
      { method: 'POST', headers: { ...base, 'cf-connecting-ip': '203.0.113.21' }, body: '{}' },
      envBase
    )
    expect(outro.status).not.toBe(429)
  })
})

describe('OpenAPI', () => {
  it('serve o documento em /api/v1/openapi.json', async () => {
    const app = createApp()
    const res = await app.request('/api/v1/openapi.json', undefined, envBase)

    expect(res.status).toBe(200)
    const doc = (await res.json()) as {
      openapi: string
      paths: Record<string, Record<string, unknown>>
      components: { securitySchemes: Record<string, { name: string }> }
    }
    expect(doc.openapi).toBe('3.1.0')
    expect(doc.paths['/auth/login']?.post).toBeTruthy()
    expect(doc.paths['/plataforma/lojas']?.get).toBeTruthy()
    expect(doc.components.securitySchemes.cookieSessao?.name).toBe('petlembra_sessao')
  })
})
