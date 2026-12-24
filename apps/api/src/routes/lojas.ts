import { Hono } from 'hono'
import { AtualizarLojaSchema, type Loja, type RespostaLogo } from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { naoEncontrado, validacao } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { COLUNAS_LOJA, mapearLoja, type LinhaLoja } from '../lib/banco'
import { exigirPerfil, exigirSessao } from '../middlewares/autenticacao'

export const lojasRoutes = new Hono<AppEnv>()

/** Tamanho máximo aceito para o logo: 2 MB. */
const TAMANHO_MAX_LOGO = 2 * 1024 * 1024

interface ImagemDetectada {
  extensao: string
  contentType: string
}

/** Detecta o formato pelo conteúdo (magic bytes). Aceita apenas PNG, JPEG e WebP. */
function detectarImagem(bytes: Uint8Array): ImagemDetectada | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { extensao: 'png', contentType: 'image/png' }
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extensao: 'jpg', contentType: 'image/jpeg' }
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { extensao: 'webp', contentType: 'image/webp' }
  }
  return null
}

/** Prefixo das chaves de logo no R2: `lojas/{lojaId}/logo.{ext}`. */
function prefixoLogo(lojaId: string): string {
  return `lojas/${lojaId}/logo.`
}

const COLUNA_POR_CAMPO: Record<string, string> = {
  nome: 'nome',
  cnpj: 'cnpj',
  telefone: 'telefone',
  email: 'email',
  antecedenciaDias: 'antecedencia_dias',
  corBase: 'cor_base',
  corAcao: 'cor_acao'
}

/** Todas as rotas exigem sessão válida; a de escrita fica restrita ao dono. */
lojasRoutes.use('*', exigirSessao)

/** GET /lojas/atual — devolve a loja da sessão. */
lojasRoutes.get('/atual', (c) => c.json<Loja>(c.get('loja')))

/** PATCH /lojas/atual — atualiza os dados e a antecedência da loja. */
lojasRoutes.patch('/atual', exigirPerfil('dono'), async (c) => {
  const dados = validar(AtualizarLojaSchema, await corpoJson(c)) as Record<string, unknown>
  const lojaId = c.get('loja').id

  const atribuicoes: string[] = []
  const valores: unknown[] = []
  for (const [campo, coluna] of Object.entries(COLUNA_POR_CAMPO)) {
    const valor = dados[campo]
    if (valor !== undefined) {
      atribuicoes.push(`${coluna} = ?`)
      valores.push(valor)
    }
  }
  if (atribuicoes.length === 0) {
    throw validacao({ campos: { _: 'Informe ao menos um campo para atualizar.' } })
  }

  atribuicoes.push('atualizado_em = ?')
  valores.push(agoraIso(), lojaId)

  await c.env.DB.prepare(`UPDATE lojas SET ${atribuicoes.join(', ')} WHERE id = ?`)
    .bind(...valores)
    .run()

  const linha = await c.env.DB.prepare(`SELECT ${COLUNAS_LOJA} FROM lojas WHERE id = ?`)
    .bind(lojaId)
    .first<LinhaLoja>()
  if (!linha) throw naoEncontrado('Loja não encontrada.')

  return c.json<Loja>(mapearLoja(linha))
})

/** POST /lojas/atual/logo — envia o logo (PNG, JPEG ou WebP, até 2 MB) para o R2. */
lojasRoutes.post('/atual/logo', exigirPerfil('dono'), async (c) => {
  const formulario = await c.req.formData().catch(() => null)
  if (!formulario) {
    throw validacao({ campos: { logo: 'Envie a imagem como formulário multipart.' } })
  }

  const valor = formulario.get('logo')
  if (valor === null || typeof valor === 'string') {
    throw validacao({ campos: { logo: 'Envie um arquivo de imagem no campo "logo".' } })
  }
  const arquivo = valor as unknown as { size: number; arrayBuffer: () => Promise<ArrayBuffer> }

  if (arquivo.size > TAMANHO_MAX_LOGO) {
    throw validacao({ campos: { logo: 'O logo deve ter no máximo 2 MB.' } })
  }

  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  const imagem = detectarImagem(bytes)
  if (!imagem) {
    throw validacao({ campos: { logo: 'Formato inválido: use PNG, JPEG ou WebP.' } })
  }

  const lojaId = c.get('loja').id
  const chave = `${prefixoLogo(lojaId)}${imagem.extensao}`

  // Remove logos antigos com outra extensão para não deixar arquivos órfãos.
  const antigos = await c.env.BUCKET.list({ prefix: prefixoLogo(lojaId) })
  for (const objeto of antigos.objects) {
    if (objeto.key !== chave) await c.env.BUCKET.delete(objeto.key)
  }

  await c.env.BUCKET.put(chave, bytes, {
    httpMetadata: { contentType: imagem.contentType }
  })

  const logoUrl = `${c.env.APP_URL.replace(/\/+$/, '')}/api/v1/lojas/atual/logo`
  await c.env.DB.prepare('UPDATE lojas SET logo_url = ?, atualizado_em = ? WHERE id = ?')
    .bind(logoUrl, agoraIso(), lojaId)
    .run()

  return c.json<RespostaLogo>({ logoUrl }, 201)
})

/** GET /lojas/atual/logo — serve o logo da loja da sessão a partir do R2. */
lojasRoutes.get('/atual/logo', async (c) => {
  const lojaId = c.get('loja').id
  const listagem = await c.env.BUCKET.list({ prefix: prefixoLogo(lojaId) })
  const objeto = listagem.objects[0]
  if (!objeto) throw naoEncontrado('A loja ainda não tem logo.')

  const dado = await c.env.BUCKET.get(objeto.key)
  if (!dado) throw naoEncontrado('A loja ainda não tem logo.')

  return c.body(dado.body, 200, {
    'content-type': dado.httpMetadata?.contentType ?? 'application/octet-stream',
    'cache-control': 'private, max-age=300'
  })
})
