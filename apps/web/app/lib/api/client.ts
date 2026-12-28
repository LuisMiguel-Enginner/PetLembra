import {
  CorpoErroSchema,
  type AceitarConvite,
  type Animal,
  type Assinatura,
  type AtualizarAnimal,
  type AtualizarLoja,
  type AtualizarProduto,
  type AtualizarTutor,
  type BloquearLoja,
  type CadastroLoja,
  type ConfirmarImportacao,
  type Contato,
  type Convite,
  type ConviteCriado,
  type CorrigirEvento,
  type CriarAnimal,
  type CriarConvite,
  type CriarEvento,
  type CriarModeloMensagem,
  type CriarProduto,
  type CriarTutor,
  type EscolherPlano,
  type EstornarEvento,
  type Evento,
  type ExcluirDadosPessoais,
  type ExportacaoLgpd,
  type ExportarLgpd,
  type FichaAnimal,
  type GerarLinkWhatsapp,
  type Id,
  type ImportarCsv,
  type ListaLojasPlataforma,
  type Login,
  type Loja,
  type Mensagem,
  type ModeloMensagem,
  type PararContatoLgpd,
  type Periodo,
  type PreviaImportacao,
  type Produto,
  type RecuperarSenha,
  type RecuperarSenhaResposta,
  type RedefinirSenha,
  type RegistrarContato,
  type RelatorioResumo,
  type RespostaFila,
  type RespostaLinkWhatsapp,
  type RespostaLogo,
  type RespostaPaginada,
  type ResultadoImportacao,
  type SaudeResposta,
  type SessaoResposta,
  type Tutor,
  type Usuario
} from '@petlembra/shared'

/** Erro de API já traduzido para uma mensagem amigável em português. */
export interface ItemCalendario {
  cicloId: string
  animalId: string
  animal: string
  tutor: string
  produto: string
  dataContato: string
  dataVencimento: string
}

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
  /** Cabeçalhos extras (ex.: `Idempotency-Key` em POST /eventos). */
  cabecalhos?: Record<string, string>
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
      headers: opcoes.cabecalhos,
      credentials: 'include'
    })
  } catch (erro) {
    throw traduzirErro(erro)
  }
}

export interface ParametrosListagem {
  pagina?: number
  porPagina?: number
  termo?: string
  [chave: string]: number | string | undefined
}

export interface ResumoPlataforma {
  mrrCentavos: number
  mrrPorPlano: { plano: string; valorCentavos: number; lojas: number }[]
  lojasPorStatus: { status: string; total: number }[]
  inadimplentes: {
    lojaId: string
    nome: string
    plano: string
    valorCentavos: number
    vencimento: string
    diasAtraso: number
  }[]
  trials: { lojaId: string; nome: string; trialAte: string }[]
  novasLojas30d: number
  cancelamentos30d: number
  ticketMedioCentavos: number
  uso: {
    lojaId: string
    nome: string
    tutores: number
    animais: number
    usuarios: number
    plano: string | null
    eventos30d: number
    eventos30dAnteriores: number
    contatos30d: number
    contatos30dAnteriores: number
    risco: boolean
    pertoDoLimite: boolean
    limiteUsuarios: number | null
    limiteAnimais: number | null
  }[]
}

/**
 * Cliente tipado por área. Autenticação, sessão, loja e usuários têm rota real
 * (Onda 2); o núcleo de negócio (tutores, animais, produtos, eventos, fila e
 * contatos) tem rota real a partir da Onda 3.
 *
 * O `fetcher` opcional permite repassar os cookies no SSR (ver `requisitar`).
 */
export function criarClienteApi(apiBase: string, fetcher: typeof $fetch = $fetch) {
  const pedir = <T>(caminho: string, opcoes: OpcoesRequisicao = {}) =>
    requisitar<T>(apiBase, caminho, opcoes, fetcher)

  return {
    buscarSaude: () => pedir<SaudeResposta>('/saude'),
    buscarStatusPlataforma: () =>
      pedir<{ api: string; banco: string; verificadoEm: string }>('/status'),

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

    // Tutores (Onda 3, B7).
    listarTutores: (params: ParametrosListagem = {}) =>
      pedir<RespostaPaginada<Tutor>>('/tutores', { query: params }),
    buscarTutor: (id: Id) => pedir<Tutor>(`/tutores/${id}`),
    criarTutor: (dados: CriarTutor) => pedir<Tutor>('/tutores', { metodo: 'POST', corpo: dados }),
    atualizarTutor: (id: Id, dados: AtualizarTutor) =>
      pedir<Tutor>(`/tutores/${id}`, { metodo: 'PATCH', corpo: dados }),

    // Animais (Onda 3, B7).
    listarAnimais: (params: { tutorId?: Id } = {}) =>
      pedir<Animal[]>('/animais', { query: params }),
    buscarAnimal: (id: Id) => pedir<FichaAnimal>(`/animais/${id}`),
    criarAnimal: (dados: CriarAnimal) =>
      pedir<Animal>('/animais', { metodo: 'POST', corpo: dados }),
    atualizarAnimal: (id: Id, dados: AtualizarAnimal) =>
      pedir<Animal>(`/animais/${id}`, { metodo: 'PATCH', corpo: dados }),

    // Produtos (Onda 3, B8).
    listarProdutos: () => pedir<Produto[]>('/produtos'),
    criarProduto: (dados: CriarProduto) =>
      pedir<Produto>('/produtos', { metodo: 'POST', corpo: dados }),
    atualizarProduto: (id: Id, dados: AtualizarProduto) =>
      pedir<Produto>(`/produtos/${id}`, { metodo: 'PATCH', corpo: dados }),

    // Eventos (Onda 3, B8). O POST exige `Idempotency-Key`.
    registrarEvento: (dados: CriarEvento, chave: string) =>
      pedir<Evento>('/eventos', {
        metodo: 'POST',
        corpo: dados,
        cabecalhos: { 'Idempotency-Key': chave }
      }),
    corrigirEvento: (dados: CorrigirEvento) =>
      pedir<Evento>('/eventos/correcao', { metodo: 'POST', corpo: dados }),
    estornarEvento: (dados: EstornarEvento) =>
      pedir<Evento>('/eventos/estorno', { metodo: 'POST', corpo: dados }),

    // Fila do dia (Onda 3, B10).
    buscarCalendario: (mes: string) =>
      pedir<{ mes: string; itens: ItemCalendario[] }>(`/fila/calendario?mes=${mes}`),

    buscarFila: (data?: string) => pedir<RespostaFila>('/fila', { query: data ? { data } : {} }),

    // Contatos (Onda 3, B10).
    listarContatos: (cicloId: Id) => pedir<Contato[]>('/contatos', { query: { cicloId } }),
    desfazerContato: (id: Id) => pedir<void>(`/contatos/${id}/desfazer`, { metodo: 'POST' }),
    registrarContato: (dados: RegistrarContato) =>
      pedir<Contato>('/contatos', { metodo: 'POST', corpo: dados }),
    gerarLinkWhatsapp: (dados: GerarLinkWhatsapp) =>
      pedir<RespostaLinkWhatsapp>('/contatos/whatsapp', { metodo: 'POST', corpo: dados }),

    // Modelos de mensagem (Onda 3, B10).
    listarModelos: () => pedir<ModeloMensagem[]>('/modelos-mensagem'),
    criarModelo: (dados: CriarModeloMensagem) =>
      pedir<ModeloMensagem>('/modelos-mensagem', { metodo: 'POST', corpo: dados }),

    // Equipe e convites (Onda 4, F13). Restrito ao dono.
    listarEquipe: () => pedir<Usuario[]>('/usuarios'),
    listarConvites: () => pedir<Convite[]>('/usuarios/convites'),
    criarConvite: (dados: CriarConvite) =>
      pedir<ConviteCriado>('/usuarios/convites', { metodo: 'POST', corpo: dados }),

    // Relatórios (Onda 4, B12).
    obterResumoRelatorio: (periodo: Periodo) =>
      pedir<RelatorioResumo>('/relatorios/resumo', {
        query: { de: periodo.de, ate: periodo.ate }
      }),

    // Importação de CSV (Onda 4, B11). O POST exige `Idempotency-Key`.
    previaImportacao: (dados: ImportarCsv, chave: string) =>
      pedir<PreviaImportacao>('/importacao/previa', {
        metodo: 'POST',
        corpo: dados,
        cabecalhos: { 'Idempotency-Key': chave }
      }),
    confirmarImportacao: (dados: ConfirmarImportacao, chave: string) =>
      pedir<ResultadoImportacao>('/importacao/confirmar', {
        metodo: 'POST',
        corpo: dados,
        cabecalhos: { 'Idempotency-Key': chave }
      }),

    // Assinatura da loja (Onda 4, B13).
    buscarAssinatura: () => pedir<Assinatura>('/assinaturas/atual'),
    escolherPlano: (dados: EscolherPlano) =>
      pedir<Assinatura & { linkPagamento?: string }>('/assinaturas/escolher', {
        metodo: 'POST',
        corpo: dados
      }),
    iniciarTesteGratis: (dados: EscolherPlano) =>
      pedir<Assinatura>('/assinaturas/teste-gratis', { metodo: 'POST', corpo: dados }),

    // Painel do admin da plataforma (Onda 4, B13 + F14).
    listarLojasPlataforma: () => pedir<ListaLojasPlataforma>('/plataforma/lojas'),
    bloquearLoja: (id: Id, dados: BloquearLoja & { senha: string; codigoMfa?: string }) =>
      pedir<Mensagem>(`/plataforma/lojas/${id}/bloquear`, { metodo: 'POST', corpo: dados }),
    desbloquearLoja: (id: Id) =>
      pedir<Mensagem>(`/plataforma/lojas/${id}/desbloquear`, { metodo: 'POST' }),
    cancelarLoja: (id: Id, dados: { motivo: string; senha: string; codigoMfa?: string }) =>
      pedir<Mensagem>(`/plataforma/lojas/${id}/cancelar`, { metodo: 'POST', corpo: dados }),
    alterarPlanoLoja: (
      id: Id,
      dados: { plano: string; trialAte?: string | null; senha: string; codigoMfa?: string }
    ) => pedir<Mensagem>(`/plataforma/lojas/${id}/plano`, { metodo: 'POST', corpo: dados }),
    listarResumoPlataforma: () => pedir<ResumoPlataforma>('/plataforma/resumo'),
    listarAuditoriaPlataforma: (lojaId?: Id, limite = 100) =>
      pedir<{ itens: Record<string, unknown>[] }>('/plataforma/auditoria', {
        query: { ...(lojaId ? { lojaId } : {}), limite }
      }),
    listarWebhooksPlataforma: () =>
      pedir<{ recebidos: number; processados: number; itens: Record<string, unknown>[] }>(
        '/plataforma/webhooks'
      ),
    listarErrosPlataforma: () =>
      pedir<{ itens: { hora: string; total: number }[] }>('/plataforma/erros'),
    obterConformidadePlataforma: () =>
      pedir<{ lojas: Record<string, unknown>[]; backupMaisRecente: unknown }>(
        '/plataforma/conformidade'
      ),
    gerarResetSenhaPlataforma: (id: Id, senha: string, codigoMfa?: string) =>
      pedir<{ link: string; expiraEm: string }>(`/plataforma/usuarios/${id}/redefinir-senha`, {
        metodo: 'POST',
        corpo: { senha, codigoMfa }
      }),
    listarSessoesAdmin: () =>
      pedir<{ atual: string; sessoes: Record<string, unknown>[] }>('/plataforma/sessoes'),
    revogarSessaoAdmin: (id: Id, senha: string, codigoMfa?: string) =>
      pedir<Mensagem>(`/plataforma/sessoes/${id}/revogar`, {
        metodo: 'POST',
        corpo: { senha, codigoMfa }
      }),
    iniciarMfaAdmin: () =>
      pedir<{ segredo: string; uri: string }>('/plataforma/seguranca/totp/iniciar', {
        metodo: 'POST'
      }),
    obterStatusMfaAdmin: () => pedir<{ ativo: boolean }>('/plataforma/seguranca/totp/status'),
    confirmarMfaAdmin: (codigo: string) =>
      pedir<Mensagem>('/plataforma/seguranca/totp/confirmar', {
        metodo: 'POST',
        corpo: { codigo }
      }),
    salvarNotaLoja: (id: Id, observacao: string) =>
      pedir<Mensagem>(`/plataforma/notas/${id}`, { metodo: 'PUT', corpo: { observacao } }),
    obterNotaLoja: (id: Id) => pedir<{ observacao: string }>(`/plataforma/notas/${id}`),
    listarUsuariosLojaPlataforma: (id: Id) =>
      pedir<{
        usuarios: { id: string; nome: string; email: string; perfil: string; ativo: number }[]
      }>(`/plataforma/lojas/${id}/usuarios`),
    agendarExpurgoLoja: (
      id: Id,
      dados: { confirmarLojaId: string; senha: string; codigoMfa?: string }
    ) =>
      pedir<{ mensagem: string; expurgoEm: string }>(`/plataforma/lojas/${id}/exclusao-agendada`, {
        metodo: 'POST',
        corpo: dados
      }),
    expurgarLoja: (id: Id, dados: { confirmarLojaId: string; senha: string; codigoMfa?: string }) =>
      pedir<Mensagem>(`/plataforma/lojas/${id}/expurgar`, { metodo: 'POST', corpo: dados }),

    // LGPD (Onda 4, B14). Restrito ao dono.
    exportarDadosLgpd: (dados: ExportarLgpd) =>
      pedir<ExportacaoLgpd>('/lgpd/exportar', { metodo: 'POST', corpo: dados }),
    pararContatoLgpd: (dados: PararContatoLgpd) =>
      pedir<Mensagem>('/lgpd/parar', { metodo: 'POST', corpo: dados }),
    excluirDadosLgpd: (dados: ExcluirDadosPessoais) =>
      pedir<Mensagem>('/lgpd/excluir', { metodo: 'POST', corpo: dados })
  }
}
