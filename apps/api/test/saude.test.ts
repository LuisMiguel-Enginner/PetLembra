import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const env = {
  ENVIRONMENT: 'test',
  API_VERSION: 'v1',
  APP_URL: 'http://localhost:3000'
} as unknown as Env

describe('GET /api/v1/saude', () => {
  it('responde 200 com o status da API', async () => {
    const app = createApp()
    const res = await app.request('/api/v1/saude', undefined, env)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    const corpo = (await res.json()) as { ok: boolean; servico: string; versao: string }
    expect(corpo.ok).toBe(true)
    expect(corpo.servico).toBe('petlembra-api')
    expect(corpo.versao).toBe('v1')
  })
})
