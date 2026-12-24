import { describe, expect, it } from 'vitest'
import { ehItemAtivo, ITENS_BARRA_INFERIOR, ITENS_NAVEGACAO } from '~/utils/navegacao'

describe('navegação', () => {
  it('tem os itens esperados com caminhos únicos', () => {
    const caminhos = ITENS_NAVEGACAO.map((item) => item.caminho)

    expect(caminhos).toContain('/')
    expect(caminhos).toContain('/tutores')
    expect(caminhos).toContain('/produtos')
    expect(caminhos).toContain('/relatorios')
    expect(caminhos).toContain('/configuracoes')
    expect(caminhos).toContain('/assinatura')

    expect(new Set(caminhos).size).toBe(caminhos.length)
  })

  it('cada item tem rótulo e pelo menos um contorno de ícone', () => {
    for (const item of ITENS_NAVEGACAO) {
      expect(item.rotulo.trim().length).toBeGreaterThan(0)
      expect(item.icone.length).toBeGreaterThan(0)
    }
  })

  it('a barra inferior usa no máximo 4 itens (os quatro principais)', () => {
    expect(ITENS_BARRA_INFERIOR.length).toBeGreaterThan(0)
    expect(ITENS_BARRA_INFERIOR.length).toBeLessThanOrEqual(4)
    expect(ITENS_BARRA_INFERIOR.map((item) => item.caminho)).toEqual(
      ITENS_NAVEGACAO.slice(0, 4).map((item) => item.caminho)
    )
  })

  it('marca corretamente o item ativo', () => {
    expect(ehItemAtivo('/', '/')).toBe(true)
    expect(ehItemAtivo('/tutores', '/')).toBe(false)

    expect(ehItemAtivo('/tutores', '/tutores')).toBe(true)
    expect(ehItemAtivo('/tutores/123', '/tutores')).toBe(true)
    expect(ehItemAtivo('/produtos', '/tutores')).toBe(false)
  })
})
