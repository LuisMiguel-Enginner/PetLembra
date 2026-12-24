import {
  CorpoErroSchema,
  type Id,
  type ItemFila,
  type Periodo,
  type Produto,
  type RelatorioResumo,
  type RespostaPaginada,
  type SaudeResposta,
  type Tutor
} from '@petlembra/shared'

/** Erro de API já traduzido para uma mensagem amigável em português. */
export class ErroApi extends Error {
  readonly codigo: string
  readonly detalhes?: unknown

  constructor(mensagem: string, codigo = 'erro_desconhecido', detalhes?: unknown) {
    super(mensagem)
    this.name = 'ErroApi'
    this.codigo = codigo
    this.detalhes = detalhes
  }
}

export const MENSAGEM_ERRO_REDE =
  'Não foi possível falar com o servidor. Confira sua conexão e tente novamente.'

/** Junta o `apiBase` ao caminho, sem barras duplicadas. */
export function montarUrl(apiBase: string, caminho: string): string {
  const base = apiBase.replace(/\/+$/, '')
  const rota = `/${caminho.replace(/^\/+/, '')}`
  return `${base}${rota}`
}

/** Extrai o corpo do erro, aceitando tanto `{ data }` (ofetch) quanto o próprio corpo. */
function extrairCorpo(erro: unknown): unknown {
  if (typeof erro === 'object' && erro !== null) {
    const objeto = erro as Record<string, unknown>
    if (objeto.data && typeof objeto.data === 'object') return objeto.data
    if ('erro' in objeto) return objeto
  }
  return erro
}

function temRespostaHttp(erro: unknown): erro is { response: { status?: number } } {
  return (
    typeof erro === 'object' &&
    erro !== null &&
    'response' in erro &&
    typeof (erro as Record<string, unknown>).response === 'object' &&
    (erro as Record<string, unknown>).response !== null
  )
}

/**
 * Converte qualquer falha do `$fetch` em um `ErroApi` com mensagem em português:
 * corpo `{ erro: { codigo, mensagem } }` da API, erro HTTP genérico ou queda de rede.
 */
export function traduzirErro(erro: unknown): ErroApi {
  if (erro instanceof ErroApi) return erro

  const analisado = CorpoErroSchema.safeParse(extrairCorpo(erro))
  if (analisado.success) {
    const { codigo, mensagem, detalhes } = analisado.data.erro
    return new ErroApi(mensagem, codigo, detalhes)
  }

  if (temRespostaHttp(erro)) {
    const status = erro.response.status
    const sufixo = status ? ` (código ${status})` : ''
    return new ErroApi(`O servidor respondeu com um erro${sufixo}. Tente novamente.`, 'erro_http')
  }

  return new ErroApi(MENSAGEM_ERRO_REDE, 'erro_rede')
}

export interface OpcoesRequisicao {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  corpo?: Record<string, unknown>
  query?: Record<string, unknown>
}

/** Requisição autenticada: envia cookies, usa o `apiBase` e traduz erros. */
export async function requisitar<T>(
  apiBase: string,
  caminho: string,
  opcoes: OpcoesRequisicao = {}
): Promise<T> {
  const url = montarUrl(apiBase, caminho)
  try {
    return await $fetch<T>(url, {
      method: opcoes.metodo ?? 'GET',
      body: opcoes.corpo,
      query: opcoes.query,
      credentials: 'include'
    })
  } catch (erro) {
    throw traduzirErro(erro)
  }
}

export interface ParametrosListagem {
  pagina?: number
  porPagina?: number
  [chave: string]: number | undefined
}

/**
 * Cliente tipado por área. Hoje só `GET /api/v1/saude` tem rota real;
 * as demais são chamadas plausíveis, prontas para as próximas ondas.
 */
export function criarClienteApi(apiBase: string) {
  return {
    buscarSaude: () => requisitar<SaudeResposta>(apiBase, '/saude'),
    listarTutores: (params: ParametrosListagem = {}) =>
      requisitar<RespostaPaginada<Tutor>>(apiBase, '/tutores', { query: params }),
    buscarTutor: (id: Id) => requisitar<Tutor>(apiBase, `/tutores/${id}`),
    listarProdutos: (params: ParametrosListagem = {}) =>
      requisitar<RespostaPaginada<Produto>>(apiBase, '/produtos', { query: params }),
    buscarFilaDoDia: () => requisitar<ItemFila[]>(apiBase, '/fila'),
    obterResumoRelatorio: (periodo: Periodo) =>
      requisitar<RelatorioResumo>(apiBase, '/relatorios/resumo', {
        query: { de: periodo.de, ate: periodo.ate }
      })
  }
}
