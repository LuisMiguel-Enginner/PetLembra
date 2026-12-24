import { describe, expect, it, vi } from 'vitest'
import { camposDoErro, criarClienteApi, ErroApi, montarUrl, traduzirErro } from '~/lib/api/client'

type Fetcher = Parameters<typeof criarClienteApi>[1]

describe('cliente da API', () => {
  it('monta a URL a partir do apiBase, sem barras duplicadas', () => {
    expect(montarUrl('/api/v1', '/saude')).toBe('/api/v1/saude')
    expect(montarUrl('/api/v1/', 'tutores')).toBe('/api/v1/tutores')
    expect(montarUrl('https://api.exemplo.com/api/v1', '/produtos')).toBe(
      'https://api.exemplo.com/api/v1/produtos'
    )
  })

  it('converte um corpo { erro: { codigo, mensagem } } em erro amigável', () => {
    const erro = traduzirErro({
      data: { erro: { codigo: 'nao_encontrado', mensagem: 'Tutor não encontrado.' } }
    })

    expect(erro).toBeInstanceOf(ErroApi)
    expect(erro.message).toBe('Tutor não encontrado.')
    expect(erro.codigo).toBe('nao_encontrado')
  })

  it('aceita o corpo de erro sem o envelope data', () => {
    const erro = traduzirErro({ erro: { codigo: 'validacao', mensagem: 'Dados inválidos.' } })

    expect(erro.message).toBe('Dados inválidos.')
    expect(erro.codigo).toBe('validacao')
  })

  it('transforma erro de rede em mensagem em português', () => {
    const erro = traduzirErro(new TypeError('fetch failed'))

    expect(erro).toBeInstanceOf(ErroApi)
    expect(erro.codigo).toBe('erro_rede')
    expect(erro.message.toLowerCase()).toContain('servidor')
  })
})

describe('cliente da API — autenticação e loja', () => {
  function criarEspiao(resposta: unknown = {}) {
    const espiao = vi.fn(async () => resposta)
    const cliente = criarClienteApi('/api/v1', espiao as unknown as Fetcher)
    return { espiao, cliente }
  }

  function ultimaChamada(espiao: ReturnType<typeof vi.fn>) {
    return espiao.mock.calls[0] as unknown as [string, Record<string, unknown>]
  }

  it('entrar envia POST /auth/login com e-mail e senha', async () => {
    const { espiao, cliente } = criarEspiao()
    await cliente.entrar({ email: 'dono@loja.com.br', senha: 'petlembra123' })

    const [url, opcoes] = ultimaChamada(espiao)
    expect(url).toBe('/api/v1/auth/login')
    expect(opcoes.method).toBe('POST')
    expect(opcoes.body).toEqual({ email: 'dono@loja.com.br', senha: 'petlembra123' })
    expect(opcoes.credentials).toBe('include')
  })

  it('buscarSessao faz GET /auth/sessao', async () => {
    const { espiao, cliente } = criarEspiao()
    await cliente.buscarSessao()

    const [url, opcoes] = ultimaChamada(espiao)
    expect(url).toBe('/api/v1/auth/sessao')
    expect(opcoes.method).toBe('GET')
  })

  it('aceitarConvite envia POST /auth/convite', async () => {
    const { espiao, cliente } = criarEspiao()
    await cliente.aceitarConvite({ token: 'tk', nome: 'Ana', senha: 'petlembra123' })

    const [url, opcoes] = ultimaChamada(espiao)
    expect(url).toBe('/api/v1/auth/convite')
    expect(opcoes.body).toEqual({ token: 'tk', nome: 'Ana', senha: 'petlembra123' })
  })

  it('atualizarLoja envia PATCH /lojas/atual', async () => {
    const { espiao, cliente } = criarEspiao()
    await cliente.atualizarLoja({ nome: 'Nova Loja' })

    const [url, opcoes] = ultimaChamada(espiao)
    expect(url).toBe('/api/v1/lojas/atual')
    expect(opcoes.method).toBe('PATCH')
  })

  it('enviarLogo envia o arquivo em FormData', async () => {
    const { espiao, cliente } = criarEspiao({ logoUrl: 'https://exemplo.com/logo.png' })
    const arquivo = new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' })
    const resposta = await cliente.enviarLogo(arquivo)

    expect(resposta.logoUrl).toBe('https://exemplo.com/logo.png')
    const [url, opcoes] = ultimaChamada(espiao)
    expect(url).toBe('/api/v1/lojas/atual/logo')
    expect(opcoes.method).toBe('POST')
    expect(opcoes.body).toBeInstanceOf(FormData)
    expect((opcoes.body as FormData).get('logo')).toBe(arquivo)
  })

  it('traduz falha do fetcher em ErroApi', async () => {
    const espiao = vi.fn(async () => {
      throw new ErroApi('Credenciais inválidas.', 'CREDENCIAIS_INVALIDAS')
    })
    const cliente = criarClienteApi('/api/v1', espiao as unknown as Fetcher)

    await expect(cliente.entrar({ email: 'x@y.com', senha: 'z' })).rejects.toBeInstanceOf(ErroApi)
  })
})

describe('camposDoErro', () => {
  it('extrai os campos de um ErroApi de validação', () => {
    const erro = new ErroApi('Dados inválidos.', 'VALIDACAO', {
      campos: { email: 'E-mail inválido.' }
    })
    expect(camposDoErro(erro)).toEqual({ email: 'E-mail inválido.' })
  })

  it('devolve objeto vazio quando não há detalhes de campo', () => {
    expect(camposDoErro(new ErroApi('Falha.', 'ERRO'))).toEqual({})
    expect(camposDoErro(new TypeError('x'))).toEqual({})
  })
})
