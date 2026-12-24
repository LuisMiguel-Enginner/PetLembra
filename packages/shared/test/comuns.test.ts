import { describe, expect, it } from 'vitest'
import { DataSchema, PaginacaoSchema, TelefoneSchema } from '../src'

describe('DataSchema', () => {
  it('aceita uma data válida no formato AAAA-MM-DD', () => {
    expect(DataSchema.safeParse('2026-12-31').success).toBe(true)
  })

  it('rejeita uma data que não existe no calendário', () => {
    expect(DataSchema.safeParse('2026-02-30').success).toBe(false)
  })

  it('rejeita o formato brasileiro DD/MM/AAAA', () => {
    expect(DataSchema.safeParse('31/12/2026').success).toBe(false)
  })
})

describe('TelefoneSchema', () => {
  it('normaliza telefone celular com máscara para +55', () => {
    const resultado = TelefoneSchema.safeParse('(11) 98888-7777')
    expect(resultado.success).toBe(true)
    if (resultado.success) {
      expect(resultado.data).toBe('+5511988887777')
    }
  })

  it('normaliza telefone fixo (DDD + 8 dígitos) para +55', () => {
    const resultado = TelefoneSchema.safeParse('1133334444')
    expect(resultado.success).toBe(true)
    if (resultado.success) {
      expect(resultado.data).toBe('+551133334444')
    }
  })

  it('aceita número já no formato internacional +55', () => {
    const resultado = TelefoneSchema.safeParse('+5511988887777')
    expect(resultado.success).toBe(true)
    if (resultado.success) {
      expect(resultado.data).toBe('+5511988887777')
    }
  })

  it('rejeita telefone inválido', () => {
    expect(TelefoneSchema.safeParse('123').success).toBe(false)
  })
})

describe('PaginacaoSchema', () => {
  it('aplica os padrões quando os campos são omitidos', () => {
    const resultado = PaginacaoSchema.parse({})
    expect(resultado.pagina).toBe(1)
    expect(resultado.porPagina).toBe(20)
  })

  it('rejeita porPagina acima de 100', () => {
    expect(PaginacaoSchema.safeParse({ porPagina: 101 }).success).toBe(false)
    expect(PaginacaoSchema.safeParse({ porPagina: '101' }).success).toBe(false)
  })

  it('aceita porPagina no limite de 100', () => {
    expect(PaginacaoSchema.safeParse({ porPagina: '100' }).success).toBe(true)
  })
})
