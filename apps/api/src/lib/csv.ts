/**
 * Parser de CSV puro (sem acesso a banco) usado pela importação de histórico
 * de compras (B11).
 *
 * Regras suportadas:
 * - delimitador `,` ou `;`, detectado a partir da linha de cabeçalho;
 * - campos entre aspas (`"..."`) que podem conter o delimitador e quebras de
 *   linha, com aspas escapadas por `""`;
 * - quebras de linha CRLF (`\r\n`) e LF (`\n`);
 * - linhas totalmente vazias no fim do arquivo são ignoradas.
 */

/** Cabeçalhos reconhecidos pelo importador (o último, `duracaoDias`, é opcional). */
export const CABECALHOS_CSV = [
  'tutor',
  'telefone',
  'animal',
  'produto',
  'tipo',
  'dataCompra',
  'duracaoDias'
] as const

export type CabecalhoCsv = (typeof CABECALHOS_CSV)[number]

/** Cabeçalhos que precisam estar presentes no arquivo. */
const CABECALHOS_OBRIGATORIOS: readonly CabecalhoCsv[] = [
  'tutor',
  'telefone',
  'animal',
  'produto',
  'tipo',
  'dataCompra'
]

/** Normaliza um nome de cabeçalho para comparação (sem caixa nem espaços). */
function normalizarCabecalho(nome: string): string {
  return nome.trim().toLowerCase().replace(/\s+/g, '')
}

/**
 * Detecta o delimitador do arquivo olhando apenas a linha de cabeçalho.
 * Conta `,` e `;` fora de trechos entre aspas; empate resolve para `,`.
 */
function detectarDelimitador(texto: string): string {
  let virgulas = 0
  let pontosVirgula = 0
  let dentroDeAspas = false

  for (let i = 0; i < texto.length; i += 1) {
    const caractere = texto.charAt(i)
    if (caractere === '"') {
      if (dentroDeAspas) {
        if (texto.charAt(i + 1) === '"') {
          i += 1
          continue
        }
        dentroDeAspas = false
      } else {
        dentroDeAspas = true
      }
      continue
    }
    if (dentroDeAspas) continue
    if (caractere === '\n' || caractere === '\r') break
    if (caractere === ',') virgulas += 1
    else if (caractere === ';') pontosVirgula += 1
  }

  return pontosVirgula > virgulas ? ';' : ','
}

/**
 * Divide o CSV em linhas e campos. Suporta aspas com delimitador e `""`
 * escapado, quebras CRLF/LF e ignora linhas totalmente vazias ao final.
 */
export function analisarCsv(texto: string): string[][] {
  const delimitador = detectarDelimitador(texto)
  const linhas: string[][] = []
  let campos: string[] = []
  let campo = ''
  let dentroDeAspas = false
  let i = 0

  const concluirLinha = (): void => {
    campos.push(campo)
    linhas.push(campos)
    campos = []
    campo = ''
  }

  while (i < texto.length) {
    const caractere = texto.charAt(i)

    if (dentroDeAspas) {
      if (caractere === '"') {
        if (texto.charAt(i + 1) === '"') {
          campo += '"'
          i += 2
          continue
        }
        dentroDeAspas = false
        i += 1
        continue
      }
      campo += caractere
      i += 1
      continue
    }

    if (caractere === '"') {
      dentroDeAspas = true
      i += 1
      continue
    }
    if (caractere === delimitador) {
      campos.push(campo)
      campo = ''
      i += 1
      continue
    }
    if (caractere === '\r') {
      concluirLinha()
      i += texto.charAt(i + 1) === '\n' ? 2 : 1
      continue
    }
    if (caractere === '\n') {
      concluirLinha()
      i += 1
      continue
    }
    campo += caractere
    i += 1
  }

  concluirLinha()

  // Ignora linhas totalmente vazias no fim do arquivo (ex.: quebra final).
  while (linhas.length > 0) {
    const ultima = linhas[linhas.length - 1]
    if (ultima && ultima.length === 1 && ultima[0] === '') linhas.pop()
    else break
  }

  return linhas
}

/** Uma linha de dados do CSV já associada aos cabeçalhos canônicos. */
export interface LinhaCsvLida {
  /** Número físico da linha no arquivo (cabeçalho = 1; a 1ª de dados = 2). */
  numero: number
  /** Valores por cabeçalho canônico (ex.: `tutor`, `dataCompra`). */
  valores: Record<string, string>
}

/** Resultado da leitura do CSV: cabeçalho original e linhas de dados. */
export interface CsvLido {
  cabecalho: string[]
  linhas: LinhaCsvLida[]
}

/**
 * Transforma o texto do CSV em `{ cabecalho, linhas }`, associando cada linha
 * de dados aos cabeçalhos canônicos (comparados ignorando caixa e espaços) e
 * informando o número físico de cada linha. Lança `Error` quando o arquivo não
 * tem cabeçalho ou quando falta um cabeçalho obrigatório; a rota trata o erro.
 */
export function lerCsv(texto: string): CsvLido {
  const linhas = analisarCsv(texto)
  const linhaCabecalho = linhas[0]
  if (!linhaCabecalho) {
    throw new Error('O CSV está vazio ou não possui cabeçalho.')
  }

  const cabecalho = linhaCabecalho.map((nome) => nome.trim())
  const indicesNormalizados = new Map<string, number>()
  cabecalho.forEach((nome, indice) => {
    const chave = normalizarCabecalho(nome)
    if (!indicesNormalizados.has(chave)) indicesNormalizados.set(chave, indice)
  })

  const indiceDasColunas = new Map<CabecalhoCsv, number>()
  for (const canonico of CABECALHOS_CSV) {
    const indice = indicesNormalizados.get(normalizarCabecalho(canonico))
    if (indice === undefined) {
      if (!CABECALHOS_OBRIGATORIOS.includes(canonico)) continue
      throw new Error(`Cabeçalho obrigatório ausente: ${canonico}.`)
    }
    indiceDasColunas.set(canonico, indice)
  }

  const linhasLidas: LinhaCsvLida[] = []
  for (let i = 1; i < linhas.length; i += 1) {
    const valoresBrutos = linhas[i]
    if (!valoresBrutos) continue
    const valores: Record<string, string> = {}
    for (const [canonico, indice] of indiceDasColunas) {
      valores[canonico] = (valoresBrutos[indice] ?? '').trim()
    }
    linhasLidas.push({ numero: i + 1, valores })
  }

  return { cabecalho, linhas: linhasLidas }
}
