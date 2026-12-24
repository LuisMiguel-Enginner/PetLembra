import { describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import { createApp } from '../src/app'
import { AppError, tratarErro } from '../src/lib/errors'

describe('Tratamento de erros JSON', () => {
  it('responde 404 em JSON para rota inexistente (sem HTML)', async () => {
    const app = createApp()
    const res = await app.request('/api/v1/inexistente')
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toContain('application/json')
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('NAO_ENCONTRADO')
  })

  it('não expõe stack trace nem mensagem interna em erro inesperado', async () => {
    const app = new Hono()
    app.onError(tratarErro)
    app.get('/explode', () => {
      throw new Error('detalhe interno secreto')
    })
    const res = await app.request('/explode')
    expect(res.status).toBe(500)
    const texto = await res.text()
    expect(texto).not.toContain('detalhe interno secreto')
    expect(texto).not.toContain('at Object')
    expect(texto).toContain('ERRO_INTERNO')
  })

  it('traduz AppError para o status e o código corretos', async () => {
    const app = new Hono()
    app.onError(tratarErro)
    app.get('/negado', () => {
      throw new AppError('SEM_PERMISSAO', 'Sem permissão.', 403)
    })
    const res = await app.request('/negado')
    expect(res.status).toBe(403)
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('SEM_PERMISSAO')
  })
})
