import { describe, expect, it } from 'vitest'
import {
  calcularDataContato,
  calcularDuracaoDias,
  calcularProgresso,
  calcularVencimento,
  estadoDaPlaqueta,
  montarReguaSemana
} from '../src/lib/ciclos'
import { compararDatas, diasDaSemana, diferencaDias, somarDias } from '../src/lib/datas'

describe('datas: virada de ano', () => {
  it('soma dias cruzando o ano', () => {
    expect(somarDias('2026-12-30', 5)).toBe('2027-01-04')
    expect(calcularVencimento('2026-12-30', 5)).toBe('2027-01-04')
    expect(diferencaDias('2026-12-30', '2027-01-04')).toBe(5)
  })

  it('subtrai dias cruzando o ano', () => {
    expect(somarDias('2027-01-02', -5)).toBe('2026-12-28')
  })
})

describe('datas: ano bissexto', () => {
  it('respeita o 29 de fevereiro em ano bissexto', () => {
    expect(somarDias('2024-02-28', 1)).toBe('2024-02-29')
    expect(somarDias('2024-02-29', 1)).toBe('2024-03-01')
  })

  it('pula o 29 de fevereiro em ano comum', () => {
    expect(somarDias('2023-02-28', 1)).toBe('2023-03-01')
  })
})

describe('duração do ciclo', () => {
  it('racao: sem intervalo (1ª compra) devolve null e não entra na fila', () => {
    expect(calcularDuracaoDias('racao', 30, ['2026-01-10'])).toBeNull()
  })

  it('racao: a 2ª compra usa o intervalo observado', () => {
    expect(calcularDuracaoDias('racao', 30, ['2026-01-10', '2026-02-09'])).toBe(30)
  })

  it('racao: usa a média dos últimos três intervalos', () => {
    const datas = ['2026-01-01', '2026-01-11', '2026-01-31', '2026-03-02', '2026-04-11']
    // intervalos: 10, 20, 30, 40 -> últimos três = 20, 30, 40 -> média 30
    expect(calcularDuracaoDias('racao', 30, datas)).toBe(30)
  })

  it('racao: ignora intervalos nulos (compras no mesmo dia)', () => {
    expect(calcularDuracaoDias('racao', 30, ['2026-01-01', '2026-01-01', '2026-01-31'])).toBe(30)
  })

  it('padrao: usa a duração cadastrada já na 1ª vez', () => {
    expect(calcularDuracaoDias('padrao', 90, ['2026-01-10'])).toBe(90)
  })
})

describe('data do contato', () => {
  it('desconta a antecedência do vencimento', () => {
    expect(calcularDataContato('2026-03-11', 3, '2026-02-09')).toBe('2026-03-08')
  })

  it('nunca fica antes da data da compra (antecedência maior que a duração)', () => {
    expect(calcularDataContato('2026-01-11', 30, '2026-01-01')).toBe('2026-01-01')
  })
})

describe('estado da plaqueta', () => {
  it('classifica atrasado, chamar hoje e em dia', () => {
    expect(estadoDaPlaqueta('2026-12-20', '2026-12-25')).toBe('atrasado')
    expect(estadoDaPlaqueta('2026-12-25', '2026-12-25')).toBe('chamar_hoje')
    expect(estadoDaPlaqueta('2027-01-06', '2026-12-25')).toBe('em_dia')
  })
})

describe('progresso do ciclo', () => {
  it('é limitado entre 0 e 1', () => {
    expect(calcularProgresso('2026-01-01', '2026-01-11', '2026-01-01')).toBe(0)
    expect(calcularProgresso('2026-01-01', '2026-01-11', '2026-01-06')).toBeCloseTo(0.5)
    expect(calcularProgresso('2026-01-01', '2026-01-11', '2026-02-01')).toBe(1)
  })
})

describe('régua da semana', () => {
  it('vai de segunda a domingo da semana da data', () => {
    // 2026-12-25 é uma sexta-feira; a semana começa em 2026-12-21.
    const dias = diasDaSemana('2026-12-25')
    expect(dias).toHaveLength(7)
    expect(dias[0]).toBe('2026-12-21')
    expect(dias[6]).toBe('2026-12-27')
  })

  it('conta os contatos por dia', () => {
    const regua = montarReguaSemana('2026-12-25', [
      '2026-12-21',
      '2026-12-25',
      '2026-12-25'
    ])
    expect(regua.dias).toHaveLength(7)
    const porDia = new Map(regua.dias.map((dia) => [dia.data, dia.quantidade]))
    expect(porDia.get('2026-12-21')).toBe(1)
    expect(porDia.get('2026-12-25')).toBe(2)
    expect(porDia.get('2026-12-22')).toBe(0)
  })
})

describe('compararDatas', () => {
  it('ordena duas datas', () => {
    expect(compararDatas('2026-01-01', '2026-01-02')).toBe(-1)
    expect(compararDatas('2026-01-02', '2026-01-02')).toBe(0)
    expect(compararDatas('2026-01-03', '2026-01-02')).toBe(1)
  })
})
