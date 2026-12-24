import { describe, expect, it } from 'vitest'
import {
  AnimalSchema,
  CicloSchema,
  ItemFilaSchema,
  LojaSchema,
  ProdutoSchema,
  RelatorioResumoSchema,
  TutorSchema,
  UsuarioSchema
} from '@petlembra/shared'
import {
  MOCK_ANIMAL,
  MOCK_CICLO,
  MOCK_ITEM_FILA,
  MOCK_LOJA,
  MOCK_PRODUTO,
  MOCK_RESUMO_RELATORIO,
  MOCK_TUTOR,
  MOCK_USUARIO
} from '~/lib/api/mocks'

describe('mocks tipados', () => {
  it('o item da fila confere com ItemFilaSchema', () => {
    expect(() => ItemFilaSchema.parse(MOCK_ITEM_FILA)).not.toThrow()
    const analisado = ItemFilaSchema.parse(MOCK_ITEM_FILA)
    expect(analisado.estadoPlaqueta).toBe('chamar_hoje')
    expect(analisado.animal.nome).toBe('Thor')
  })

  it('tutor, animal, produto e ciclo conferem com seus schemas', () => {
    expect(() => TutorSchema.parse(MOCK_TUTOR)).not.toThrow()
    expect(() => AnimalSchema.parse(MOCK_ANIMAL)).not.toThrow()
    expect(() => ProdutoSchema.parse(MOCK_PRODUTO)).not.toThrow()
    expect(() => CicloSchema.parse(MOCK_CICLO)).not.toThrow()
  })

  it('loja, usuário e resumo de relatório conferem com seus schemas', () => {
    expect(() => LojaSchema.parse(MOCK_LOJA)).not.toThrow()
    expect(() => UsuarioSchema.parse(MOCK_USUARIO)).not.toThrow()
    expect(() => RelatorioResumoSchema.parse(MOCK_RESUMO_RELATORIO)).not.toThrow()

    const resumo = RelatorioResumoSchema.parse(MOCK_RESUMO_RELATORIO)
    expect(resumo.taxa).toBeGreaterThanOrEqual(0)
    expect(resumo.taxa).toBeLessThanOrEqual(1)
  })
})
