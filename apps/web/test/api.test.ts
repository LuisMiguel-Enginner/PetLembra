import { describe, expect, it } from 'vitest'
import { ErroApi, montarUrl, traduzirErro } from '~/lib/api/client'

describe('cliente da API', () => {
  it('monta a URL a partir do apiBase, sem barras duplicadas', () => {
    expect(montarUrl('/api/v1', '/saude')).toBe('/api/v1/saude')
    expect(montarUrl('/api/v1/', 'tutores')).toBe('/api/v1/tutores')
    expect(montarUrl('https://api.exemplo.com/api/v1', '/produtos')).toBe(
      'https://api.exemplo.com/api/v1/produtos'
    )
  })

  it('converte um corpo { erro: { codigo, mensagem } } em erro amigável', () => {
    const erro = traduzirErro({
      data: { erro: { codigo: 'nao_encontrado', mensagem: 'Tutor não encontrado.' } }
    })

    expect(erro).toBeInstanceOf(ErroApi)
    expect(erro.message).toBe('Tutor não encontrado.')
    expect(erro.codigo).toBe('nao_encontrado')
  })

  it('aceita o corpo de erro sem o envelope data', () => {
    const erro = traduzirErro({ erro: { codigo: 'validacao', mensagem: 'Dados inválidos.' } })

    expect(erro.message).toBe('Dados inválidos.')
    expect(erro.codigo).toBe('validacao')
  })

  it('transforma erro de rede em mensagem em português', () => {
    const erro = traduzirErro(new TypeError('fetch failed'))

    expect(erro).toBeInstanceOf(ErroApi)
    expect(erro.codigo).toBe('erro_rede')
    expect(erro.message.toLowerCase()).toContain('servidor')
  })
})
