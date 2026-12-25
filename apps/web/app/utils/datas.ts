/**
 * Datas do painel, sempre tratadas como strings AAAA-MM-DD no fuso
 * America/Sao_Paulo, espelhando o comportamento da API. A aritmética é feita em
 * UTC (meio-dia) para não depender do fuso do navegador.
 */
import { ESTADOS_PLAQUETA, type EstadoPlaqueta } from '@petlembra/shared'

const FORMATO_SAO_PAULO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

const FORMATO_SEMANA = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })

/** Data de hoje (AAAA-MM-DD) em America/Sao_Paulo. */
export function hojeSaoPaulo(): string {
  return FORMATO_SAO_PAULO.format(new Date())
}

/** Instante UTC ao meio-dia da data informada (evita deslocamento de fuso). */
function paraInstante(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number)
  return Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1, 12)
}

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

/** Compara duas datas: -1 se `a` < `b`, 0 se iguais, 1 se `a` > `b`. */
export function compararDatas(a: string, b: string): number {
  const ia = paraInstante(a)
  const ib = paraInstante(b)
  if (ia < ib) return -1
  if (ia > ib) return 1
  return 0
}

/** Formata AAAA-MM-DD como DD/MM (ex.: 2026-12-25 → 25/12). */
export function formatarDiaMes(data: string): string {
  const [, mes, dia] = data.split('-')
  return `${dia ?? ''}/${mes ?? ''}`
}

/** Sigla do dia da semana em português (ex.: seg, ter, qua). */
export function rotuloDiaSemana(data: string): string {
  return FORMATO_SEMANA.format(new Date(paraInstante(data))).replace('.', '')
}

/** Formata AAAA-MM-DD como DD/MM/AAAA. */
export function formatarDataCompleta(data: string): string {
  const [ano, mes, dia] = data.split('-')
  return `${dia ?? ''}/${mes ?? ''}/${ano ?? ''}`
}

/** Estado da plaqueta a partir da data de contato comparada a hoje. */
export function estadoPlaqueta(dataContato: string, hoje: string): EstadoPlaqueta {
  const comparacao = compararDatas(dataContato, hoje)
  if (comparacao === 0) return ESTADOS_PLAQUETA.CHAMAR_HOJE
  return comparacao < 0 ? ESTADOS_PLAQUETA.ATRASADO : ESTADOS_PLAQUETA.EM_DIA
}
