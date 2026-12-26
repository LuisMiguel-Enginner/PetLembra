import { createMiddleware } from 'hono/factory'
import { PERFIS, type Perfil } from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError, naoAutenticado, semPermissao } from '../lib/errors'
import { lerCookieSessao, lerTokenSessao } from '../lib/sessao'
import {
  COLUNAS_LOJA,
  COLUNAS_USUARIO,
  mapearLoja,
  mapearUsuario,
  type LinhaLoja,
  type LinhaUsuario
} from '../lib/banco'

/**
 * Exige uma sessão válida: valida o JWT do cookie, recarrega usuário e loja do
 * banco e injeta os dois no contexto. Falha com 401 quando não há sessão válida
 * e com 403 quando a loja está bloqueada ou cancelada.
 */
export const exigirSessao = createMiddleware<AppEnv>(async (c, next) => {
  const segredo = c.env.JWT_SECRET
  if (!segredo) {
    throw new AppError('CONFIG_AUSENTE', 'Servidor sem segredo de sessão configurado.', 500)
  }

  const token = lerCookieSessao(c)
  if (!token) throw naoAutenticado()

  const dados = await lerTokenSessao(token, segredo)
  if (!dados) throw naoAutenticado()

  const linhaUsuario = await c.env.DB.prepare(
    `SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = ?`
  )
    .bind(dados.sub)
    .first<LinhaUsuario>()

  if (!linhaUsuario || linhaUsuario.ativo !== 1) {
    throw naoAutenticado('Sessão inválida ou expirada.')
  }

  const usuario = mapearUsuario(linhaUsuario)

  const linhaLoja = await c.env.DB.prepare(`SELECT ${COLUNAS_LOJA} FROM lojas WHERE id = ?`)
    .bind(usuario.lojaId)
    .first<LinhaLoja>()

  if (!linhaLoja) throw naoAutenticado('Loja da sessão não encontrada.')
  // Entrar, preencher o CNPJ e pagar ficam abertos mesmo sem pagamento.
  const livre = /^\/api\/v1\/(auth|assinaturas|lojas)(\/|$)/.test(c.req.path)
  if (!livre) {
    if (linhaLoja.status !== 'ativa') {
      throw new AppError('LOJA_INATIVA', 'A loja está bloqueada ou cancelada.', 403)
    }
    if (c.env.COBRANCA_OBRIGATORIA !== 'nao') {
      const paga = await c.env.DB.prepare(
        `SELECT 1 FROM assinaturas WHERE loja_id = ?
            AND (status = 'ativa' OR (status = 'teste' AND trial_ate >= ?))`
      )
        .bind(usuario.lojaId, new Date().toISOString().slice(0, 10))
        .first()
      if (!paga) {
        throw new AppError('PAGAMENTO_PENDENTE', 'Assine um plano e pague para usar o sistema.', 403)
      }
    }
  }

  c.set('usuario', usuario)
  c.set('loja', mapearLoja(linhaLoja))

  await next()
})

/** Exige que o usuário da sessão tenha um dos perfis informados. */
export function exigirPerfil(...perfis: Perfil[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const usuario = c.get('usuario')
    if (!usuario) throw naoAutenticado()
    if (!perfis.includes(usuario.perfil)) throw semPermissao()
    await next()
  })
}

/**
 * Exige uma sessão de administrador da plataforma. Diferente de `exigirSessao`,
 * não carrega loja (o admin não pertence a nenhuma loja): valida o JWT e o
 * usuário, confirma o perfil e injeta apenas `usuario` no contexto.
 */
export const exigirAdminPlataforma = createMiddleware<AppEnv>(async (c, next) => {
  const segredo = c.env.JWT_SECRET
  if (!segredo) {
    throw new AppError('CONFIG_AUSENTE', 'Servidor sem segredo de sessão configurado.', 500)
  }

  const token = lerCookieSessao(c)
  if (!token) throw naoAutenticado()

  const dados = await lerTokenSessao(token, segredo)
  if (!dados || dados.perfil !== PERFIS.ADMIN_PLATAFORMA) throw naoAutenticado()

  const linhaUsuario = await c.env.DB.prepare(
    `SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = ?`
  )
    .bind(dados.sub)
    .first<LinhaUsuario>()

  if (
    !linhaUsuario ||
    linhaUsuario.ativo !== 1 ||
    linhaUsuario.perfil !== PERFIS.ADMIN_PLATAFORMA
  ) {
    throw naoAutenticado('Sessão inválida ou expirada.')
  }

  c.set('usuario', mapearUsuario(linhaUsuario))
  await next()
})
