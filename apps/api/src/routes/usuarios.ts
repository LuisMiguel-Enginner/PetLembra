import { Hono } from 'hono'
import {
  CriarConviteSchema,
  DIAS_VALIDADE_CONVITE,
  type Convite,
  type ConviteCriado,
  type Usuario
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import { COLUNAS_USUARIO, mapearConvite, mapearUsuario, type LinhaConvite, type LinhaUsuario } from '../lib/banco'
import { gerarToken, hashToken } from '../lib/senha'
import { exigirPerfil, exigirSessao } from '../middlewares/autenticacao'

import { enviarEmail } from '../lib/email'

import { limiteDoPlano, limitesDaLoja } from '../lib/plano'

export const usuariosRoutes = new Hono<AppEnv>()

/** Gestão de equipe é restrita ao dono; a rota exige sessão válida. */
usuariosRoutes.use('*', exigirSessao, exigirPerfil('dono'))

/** GET /usuarios — lista a equipe da loja da sessão. */
usuariosRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE loja_id = ? ORDER BY nome`
  )
    .bind(c.get('loja').id)
    .all<LinhaUsuario>()
  return c.json<Usuario[]>(results.map(mapearUsuario))
})

/** GET /usuarios/convites — lista os convites emitidos pela loja. */
usuariosRoutes.get('/convites', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, loja_id, email, perfil, expira_em, usado_em
       FROM convites WHERE loja_id = ? ORDER BY criado_em DESC`
  )
    .bind(c.get('loja').id)
    .all<LinhaConvite>()
  return c.json<Convite[]>(results.map(mapearConvite))
})

/**
 * POST /usuarios/convites — cria um convite com validade. O token só é conhecido
 * agora (guardamos apenas o hash); o link volta na resposta para a loja enviá-lo.
 */
usuariosRoutes.post('/convites', async (c) => {
  const { email, perfil } = validar(CriarConviteSchema, await corpoJson(c))
  const lojaId = c.get('loja').id

  const existente = await c.env.DB.prepare('SELECT id FROM usuarios WHERE email = ?')
    .bind(email)
    .first()
  if (existente) throw new AppError('EMAIL_EM_USO', 'Este e-mail já está cadastrado.', 409)

  const { usuarios: maximo } = await limitesDaLoja(c.env.DB, lojaId)
  if (maximo !== null) {
    // Convites ainda válidos também ocupam vaga.
    const uso = await c.env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM usuarios WHERE loja_id = ?1 AND ativo = 1)
            + (SELECT COUNT(*) FROM convites WHERE loja_id = ?1 AND usado_em IS NULL AND expira_em > ?2) AS n`
    )
      .bind(lojaId, new Date().toISOString())
      .first<{ n: number }>()
    if ((uso?.n ?? 0) >= maximo) throw limiteDoPlano(`Seu plano permite ${maximo} usuários.`)
  }

  const token = gerarToken()
  const tokenHash = await hashToken(token)
  const agora = agoraIso()
  const expiraEm = new Date(Date.now() + DIAS_VALIDADE_CONVITE * 24 * 60 * 60 * 1000).toISOString()
  const id = crypto.randomUUID()

  await c.env.DB.prepare(
    `INSERT INTO convites (id, loja_id, email, perfil, token_hash, expira_em, criado_por, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, lojaId, email, perfil, tokenHash, expiraEm, c.get('usuario').id, agora)
    .run()

  const convite: Convite = { id, email, perfil, expiraEm }
  const link = `${c.env.APP_URL.replace(/\/+$/, '')}/convite?token=${token}`
  await enviarEmail(c.env, email, 'Convite para a equipe no PetLembra', `Abra para criar sua senha: ${link}`)
  return c.json<ConviteCriado>({ convite, link }, 201)
})
