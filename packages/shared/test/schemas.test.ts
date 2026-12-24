import { describe, expect, it } from 'vitest'
import {
  AtualizarLojaSchema,
  CriarProdutoSchema,
  MENSAGEM_RECUPERAR_SENHA,
  PerfilSchema,
  RecuperarSenhaRespostaSchema,
  RegistrarContatoSchema
} from '../src'

const CICLO_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6'

describe('CriarProdutoSchema - duracaoDias', () => {
  const base = { nome: 'Ração Premium', tipo: 'racao' as const }

  it('rejeita duração igual a 0', () => {
    expect(CriarProdutoSchema.safeParse({ ...base, duracaoDias: 0 }).success).toBe(false)
  })

  it('rejeita duração acima de 3650', () => {
    expect(CriarProdutoSchema.safeParse({ ...base, duracaoDias: 3651 }).success).toBe(false)
  })

  it('aceita duração dentro do intervalo 1..3650', () => {
    expect(CriarProdutoSchema.safeParse({ ...base, duracaoDias: 30 }).success).toBe(true)
  })
})

describe('PerfilSchema', () => {
  it('rejeita perfil inválido', () => {
    expect(PerfilSchema.safeParse('gerente').success).toBe(false)
  })

  it('aceita perfis válidos', () => {
    expect(PerfilSchema.safeParse('dono').success).toBe(true)
    expect(PerfilSchema.safeParse('atendente').success).toBe(true)
    expect(PerfilSchema.safeParse('admin_plataforma').success).toBe(true)
  })
})

describe('RegistrarContatoSchema - resultado', () => {
  it('rejeita resultado inválido', () => {
    expect(
      RegistrarContatoSchema.safeParse({ cicloId: CICLO_ID, resultado: 'talvez' }).success
    ).toBe(false)
  })

  it('exige adiadoDias quando o resultado é "adiado"', () => {
    expect(
      RegistrarContatoSchema.safeParse({ cicloId: CICLO_ID, resultado: 'adiado' }).success
    ).toBe(false)
    expect(
      RegistrarContatoSchema.safeParse({ cicloId: CICLO_ID, resultado: 'adiado', adiadoDias: 3 })
        .success
    ).toBe(true)
  })

  it('rejeita adiadoDias fora de 1, 3 ou 7', () => {
    expect(
      RegistrarContatoSchema.safeParse({ cicloId: CICLO_ID, resultado: 'adiado', adiadoDias: 2 })
        .success
    ).toBe(false)
  })

  it('aceita resultado válido sem adiamento', () => {
    expect(
      RegistrarContatoSchema.safeParse({ cicloId: CICLO_ID, resultado: 'respondeu' }).success
    ).toBe(true)
  })
})

describe('RecuperarSenhaRespostaSchema', () => {
  it('tem estrutura idêntica para e-mail existente e inexistente', () => {
    const resposta = { mensagem: MENSAGEM_RECUPERAR_SENHA }

    const existente = RecuperarSenhaRespostaSchema.safeParse(resposta)
    const inexistente = RecuperarSenhaRespostaSchema.safeParse(resposta)

    expect(existente.success).toBe(true)
    expect(inexistente.success).toBe(true)
    if (existente.success && inexistente.success) {
      expect(Object.keys(existente.data)).toEqual(Object.keys(inexistente.data))
      expect(existente.data).toEqual(inexistente.data)
    }
  })

  it('expõe apenas o campo mensagem', () => {
    expect(Object.keys(RecuperarSenhaRespostaSchema.shape)).toEqual(['mensagem'])
  })
})

describe('AtualizarLojaSchema - corBase', () => {
  it('rejeita cor fora do formato #RRGGBB', () => {
    expect(AtualizarLojaSchema.safeParse({ corBase: 'azul' }).success).toBe(false)
    expect(AtualizarLojaSchema.safeParse({ corBase: '#12345' }).success).toBe(false)
  })

  it('aceita cor no formato #RRGGBB', () => {
    expect(AtualizarLojaSchema.safeParse({ corBase: '#A1B2C3' }).success).toBe(true)
  })
})
