/**
 * Regras puras de ciclo (B9). Sem acesso a banco nem a relógio: recebem as
 * datas e devolvem o resultado, o que torna os casos-limite (virada de ano,
 * bissexto, 1ª e 2ª compra de ração, estorno, antecedência maior que a duração)
 * fáceis de testar.
 */
import {
  DURACAO_MAX_DIAS,
  DURACAO_MIN_DIAS,
  ESTADOS_PLAQUETA,
  TIPOS_PRODUTO,
  type EstadoPlaqueta,
  type ReguaSemana
} from '@petlembra/shared'
import { compararDatas, diasDaSemana, diferencaDias, somarDias } from './datas'

/** Arredonda e mantém a duração dentro dos limites do produto (1..3650). */
function limitarDuracao(dias: number): number {
  return Math.min(DURACAO_MAX_DIAS, Math.max(DURACAO_MIN_DIAS, Math.round(dias)))
}

/**
 * Duração de um ciclo, em dias.
 * - `padrao`: sempre a duração cadastrada no produto.
 * - `racao`: média dos últimos três intervalos não nulos entre usos do mesmo
 *   animal e produto. Na primeira compra (sem intervalo) devolve `null`: a
 *   ração só entra na fila a partir da 2ª compra.
 *
 * `datasUso` deve conter as datas em ordem crescente, incluindo o uso atual.
 */
export function calcularDuracaoDias(
  tipo: string,
  duracaoProdutoDias: number,
  datasUso: string[]
): number | null {
  if (tipo !== TIPOS_PRODUTO.RACAO) return limitarDuracao(duracaoProdutoDias)

  const intervalos: number[] = []
  for (let i = 1; i < datasUso.length; i += 1) {
    const anterior = datasUso[i - 1]
    const atual = datasUso[i]
    if (anterior === undefined || atual === undefined) continue
    const diferenca = diferencaDias(anterior, atual)
    if (diferenca > 0) intervalos.push(diferenca)
  }

  const ultimos = intervalos.slice(-3)
  if (ultimos.length === 0) return null

  const media = ultimos.reduce((soma, valor) => soma + valor, 0) / ultimos.length
  return limitarDuracao(media)
}

/** Vencimento = data da compra + duração. */
export function calcularVencimento(dataCompra: string, duracaoDias: number): string {
  return somarDias(dataCompra, duracaoDias)
}

/**
 * Data do contato = vencimento − antecedência da loja. Nunca antes da compra,
 * o que cobre o caso de antecedência maior que a duração do produto.
 */
export function calcularDataContato(
  vencimento: string,
  antecedenciaDias: number,
  dataCompra: string
): string {
  const candidato = somarDias(vencimento, -antecedenciaDias)
  return compararDatas(candidato, dataCompra) < 0 ? dataCompra : candidato
}

/** Estado da plaqueta a partir da data do contato comparada a hoje. */
export function estadoDaPlaqueta(dataContato: string, hoje: string): EstadoPlaqueta {
  const comparacao = compararDatas(dataContato, hoje)
  if (comparacao === 0) return ESTADOS_PLAQUETA.CHAMAR_HOJE
  return comparacao < 0 ? ESTADOS_PLAQUETA.ATRASADO : ESTADOS_PLAQUETA.EM_DIA
}

/** Fração do ciclo já percorrida (0 a 1) na data informada. */
export function calcularProgresso(dataCompra: string, vencimento: string, data: string): number {
  const total = diferencaDias(dataCompra, vencimento)
  if (total <= 0) return 1
  const decorrido = diferencaDias(dataCompra, data)
  return Math.min(1, Math.max(0, decorrido / total))
}

/** Régua da semana (segunda a domingo) com a contagem de contatos por dia. */
export function montarReguaSemana(hoje: string, datasContato: string[]): ReguaSemana {
  const contagem = new Map<string, number>()
  for (const data of datasContato) {
    contagem.set(data, (contagem.get(data) ?? 0) + 1)
  }
  return {
    dias: diasDaSemana(hoje).map((data) => ({ data, quantidade: contagem.get(data) ?? 0 }))
  }
}
