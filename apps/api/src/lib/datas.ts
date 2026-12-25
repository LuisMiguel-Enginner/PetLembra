/**
 * Utilitários de data no fuso America/Sao_Paulo.
 * Todas as datas de negócio são strings AAAA-MM-DD; a aritmética é feita em
 * UTC para evitar qualquer influência do fuso do processo.
 */

const FORMATO_SP = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

/** Data de hoje (AAAA-MM-DD) em America/Sao_Paulo. */
export function hojeSaoPaulo(): string {
  return FORMATO_SP.format(new Date())
}

/** Converte AAAA-MM-DD em milissegundos UTC à meia-noite. */
export function paraInstante(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number)
  return Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1)
}

/** Converte milissegundos UTC em AAAA-MM-DD. */
function paraData(instante: number): string {
  const d = new Date(instante)
  const ano = d.getUTCFullYear().toString().padStart(4, '0')
  const mes = (d.getUTCMonth() + 1).toString().padStart(2, '0')
  const dia = d.getUTCDate().toString().padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

/** Soma (ou subtrai, com valor negativo) dias a uma data AAAA-MM-DD. */
export function somarDias(data: string, dias: number): string {
  return paraData(paraInstante(data) + dias * 86_400_000)
}

/** Diferença inteira em dias de `de` até `para` (positiva quando `para` é depois). */
export function diferencaDias(de: string, para: string): number {
  return Math.round((paraInstante(para) - paraInstante(de)) / 86_400_000)
}

/** Compara duas datas: -1 se `a` < `b`, 0 se iguais, 1 se `a` > `b`. */
export function compararDatas(a: string, b: string): number {
  const ia = paraInstante(a)
  const ib = paraInstante(b)
  if (ia < ib) return -1
  if (ia > ib) return 1
  return 0
}

/** Dia da semana (0 = domingo … 6 = sábado) de uma data AAAA-MM-DD. */
export function diaDaSemana(data: string): number {
  return new Date(paraInstante(data)).getUTCDay()
}

/** Segunda-feira da semana que contém a data. */
export function inicioDaSemana(data: string): string {
  const dia = diaDaSemana(data)
  const recuo = dia === 0 ? 6 : dia - 1
  return somarDias(data, -recuo)
}

/** As sete datas (segunda a domingo) da semana que contém a data. */
export function diasDaSemana(data: string): string[] {
  const inicio = inicioDaSemana(data)
  return Array.from({ length: 7 }, (_, indice) => somarDias(inicio, indice))
}
