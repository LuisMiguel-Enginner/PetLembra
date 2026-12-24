import {
  CorpoErroSchema,
  type AceitarConvite,
  type AtualizarLoja,
  type CadastroLoja,
  type Id,
  type ItemFila,
  type Login,
  type Loja,
  type Mensagem,
  type Periodo,
  type Produto,
  type RecuperarSenha,
  type RecuperarSenhaResposta,
  type RedefinirSenha,
  type RelatorioResumo,
  type RespostaLogo,
  type RespostaPaginada,
  type SaudeResposta,
  type SessaoResposta,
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

/**
 * Extrai os erros por campo de um `ErroApi` de validação (formato `detalhes.campos`).
 * Devolve um objeto vazio quando o erro não traz detalhes de campo.
 */
export function camposDoErro(erro: unknown): Record<string, string> {
  if (erro instanceof ErroApi) {
    const detalhes = erro.detalhes
    if (detalhes && typeof detalhes === 'object' && 'campos' in detalhes) {
      const campos = (detalhes as { campos?: unknown }).campos
      if (campos && typeof campos === 'object') return campos as Record<string, string>
    }
  }
  return {}
}

export interface OpcoesRequisicao {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  corpo?: Record<string, unknown>
  query?: Record<string, unknown>
}

/**
 * Requisição autenticada: envia cookies, usa o `apiBase` e traduz erros.
 *
 * O `fetcher` permite trocar o `$fetch` global por um que repasse os cookies da
 * requisição recebida durante o SSR (`useRequestFetch`), mantendo a sessão.
 */
export async function requisitar<T>(
  apiBase: string,
  caminho: string,
  opcoes: OpcoesRequisicao = {},
  fetcher: typeof $fetch = $fetch
): Promise<T> {
  const url = montarUrl(apiBase, caminho)
  try {
    return await fetcher<T>(url, {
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
 * Cliente tipado por área. Autenticação, sessão, loja e usuários já têm rota real
 * (Onda 2); as telas de negócio são chamadas plausíveis, prontas para as próximas ondas.
 *
 * O `fetcher` opcional permite repassar os cookies no SSR (ver `requisitar`).
 */
export function criarClienteApi(apiBase: string, fetcher: typeof $fetch = $fetch) {
  const pedir = <T>(caminho: string, opcoes: OpcoesRequisicao = {}) =>
    requisitar<T>(apiBase, caminho, opcoes, fetcher)

  return {
    buscarSaude: () => pedir<SaudeResposta>('/saude'),

    // Autenticação e sessão (Onda 2).
    entrar: (dados: Login) =>
      pedir<SessaoResposta>('/auth/login', { metodo: 'POST', corpo: dados }),
    cadastrar: (dados: CadastroLoja) =>
      pedir<SessaoResposta>('/auth/cadastro', { metodo: 'POST', corpo: dados }),
    sair: () => pedir<Mensagem>('/auth/sair', { metodo: 'POST' }),
    buscarSessao: () => pedir<SessaoResposta>('/auth/sessao'),
    recuperarSenha: (dados: RecuperarSenha) =>
      pedir<RecuperarSenhaResposta>('/auth/recuperar-senha', { metodo: 'POST', corpo: dados }),
    redefinirSenha: (dados: RedefinirSenha) =>
      pedir<Mensagem>('/auth/redefinir-senha', { metodo: 'POST', corpo: dados }),
    aceitarConvite: (dados: AceitarConvite) =>
      pedir<SessaoResposta>('/auth/convite', { metodo: 'POST', corpo: dados }),

    // Loja da sessão (Onda 2).
    atualizarLoja: (dados: AtualizarLoja) =>
      pedir<Loja>('/lojas/atual', { metodo: 'PATCH', corpo: dados }),
    enviarLogo: async (arquivo: File): Promise<RespostaLogo> => {
      const formulario = new FormData()
      formulario.append('logo', arquivo)
      try {
        return await fetcher<RespostaLogo>(montarUrl(apiBase, '/lojas/atual/logo'), {
          method: 'POST',
          body: formulario,
          credentials: 'include'
        })
      } catch (erro) {
        throw traduzirErro(erro)
      }
    },

    // Telas de negócio (chegam nas próximas ondas).
    listarTutores: (params: ParametrosListagem = {}) =>
      pedir<RespostaPaginada<Tutor>>('/tutores', { query: params }),
    buscarTutor: (id: Id) => pedir<Tutor>(`/tutores/${id}`),
    listarProdutos: (params: ParametrosListagem = {}) =>
      pedir<RespostaPaginada<Produto>>('/produtos', { query: params }),
    buscarFilaDoDia: () => pedir<ItemFila[]>('/fila'),
    obterResumoRelatorio: (periodo: Periodo) =>
      pedir<RelatorioResumo>('/relatorios/resumo', {
        query: { de: periodo.de, ate: periodo.ate }
      })
  }
}
