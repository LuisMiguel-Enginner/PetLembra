import { Hono, type Context } from 'hono'
import {
  AceitarConviteSchema,
  ANTECEDENCIA_PADRAO_DIAS,
  CadastroLojaSchema,
  LoginSchema,
  MENSAGEM_RECUPERAR_SENHA,
  PERFIS,
  RecuperarSenhaSchema,
  RedefinirSenhaSchema,
  type Mensagem,
  type Perfil,
  type RecuperarSenhaResposta,
  type SessaoResposta
} from '@petlembra/shared'
import type { AppEnv } from '../tipos'
import { AppError, naoAutenticado } from '../lib/errors'
import { agoraIso, corpoJson, validar } from '../lib/validar'
import {
  COLUNAS_LOJA,
  COLUNAS_USUARIO,
  mapearLoja,
  mapearUsuario,
  type LinhaConvite,
  type LinhaLoja,
  type LinhaToken,
  type LinhaUsuario,
  type LinhaUsuarioComSenha
} from '../lib/banco'
import { gerarHashSenha, gerarToken, hashToken, verificarSenha } from '../lib/senha'
import {
  assinarTokenSessao,
  definirCookieSessao,
  lerCookieSessao,
  limparCookieSessao,
  segredoObrigatorio,
  VALIDADE_ADMIN_SEGUNDOS,
  VALIDADE_USUARIO_SEGUNDOS,
  lerTokenSessao
} from '../lib/sessao'
import { exigirSessao } from '../middlewares/autenticacao'

import { enviarEmail } from '../lib/email'
import { revelarSegredoTotp, verificarCodigoTotp } from '../lib/totp'

export const authRoutes = new Hono<AppEnv>()

/** Hash/salt falsos para gastar o mesmo tempo quando o e-mail não existe. */
const HASH_FALSO = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const SALT_FALSO = 'AAAAAAAAAAAAAAAAAAAAAA=='

/** Lê usuário + loja do banco e monta a resposta de sessão. */
async function carregarSessao(db: D1Database, usuarioId: string): Promise<SessaoResposta> {
  const linhaUsuario = await db
    .prepare(`SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = ?`)
    .bind(usuarioId)
    .first<LinhaUsuario>()
  if (!linhaUsuario) throw naoAutenticado('Usuário não encontrado.')

  const usuario = mapearUsuario(linhaUsuario)
  const linhaLoja = await db
    .prepare(`SELECT ${COLUNAS_LOJA} FROM lojas WHERE id = ?`)
    .bind(usuario.lojaId)
    .first<LinhaLoja>()
  // O admin da plataforma não pertence a nenhuma loja.
  if (!linhaLoja) {
    if (usuario.perfil === PERFIS.ADMIN_PLATAFORMA) return { usuario, loja: null }
    throw naoAutenticado('Loja do usuário não encontrada.')
  }

  return { usuario, loja: mapearLoja(linhaLoja) }
}

/** Assina o JWT e grava o cookie HttpOnly da sessão. */
async function iniciarSessao(
  c: Context<AppEnv>,
  usuarioId: string,
  lojaId: string | null,
  perfil: Perfil
): Promise<void> {
  const sid = crypto.randomUUID()
  const validade =
    perfil === PERFIS.ADMIN_PLATAFORMA ? VALIDADE_ADMIN_SEGUNDOS : VALIDADE_USUARIO_SEGUNDOS
  const criadoEm = agoraIso()
  const expiraEm = new Date(Date.now() + validade * 1000).toISOString()
  await c.env.DB.prepare(
    `INSERT INTO sessoes (id, usuario_id, criado_em, expira_em, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      sid,
      usuarioId,
      criadoEm,
      expiraEm,
      c.req.header('cf-connecting-ip') ?? c.req.header('x-real-ip') ?? null,
      c.req.header('user-agent') ?? null
    )
    .run()
  const token = await assinarTokenSessao(
    { sub: usuarioId, ...(lojaId ? { lojaId } : {}), perfil, sid },
    segredoObrigatorio(c.env.JWT_SECRET)
  )
  definirCookieSessao(c, token, c.env.ENVIRONMENT, perfil)
}

/** POST /auth/cadastro — cria a loja e o usuário dono e já inicia a sessão. */
authRoutes.post('/cadastro', async (c) => {
  const dados = validar(CadastroLojaSchema, await corpoJson(c))
  const db = c.env.DB

  const existente = await db
    .prepare('SELECT id FROM usuarios WHERE email = ?')
    .bind(dados.email)
    .first()
  if (existente) throw new AppError('EMAIL_EM_USO', 'Este e-mail já está cadastrado.', 409)

  const agora = agoraIso()
  const lojaId = crypto.randomUUID()
  const usuarioId = crypto.randomUUID()
  const { hash, salt } = await gerarHashSenha(dados.senha)

  await db.batch([
    db
      .prepare(
        `INSERT INTO lojas (id, nome, antecedencia_dias, cor_base, cor_acao, status, criado_em, atualizado_em)
         VALUES (?, ?, ?, '#14322b', '#cfa760', 'ativa', ?, ?)`
      )
      .bind(lojaId, dados.nomeLoja, ANTECEDENCIA_PADRAO_DIAS, agora, agora),
    db
      .prepare(
        `INSERT INTO usuarios (id, loja_id, nome, email, senha_hash, senha_salt, perfil, ativo, criado_em, atualizado_em)
         VALUES (?, ?, ?, ?, ?, ?, 'dono', 1, ?, ?)`
      )
      .bind(usuarioId, lojaId, dados.nome, dados.email, hash, salt, agora, agora)
  ])

  await iniciarSessao(c, usuarioId, lojaId, PERFIS.DONO)
  return c.json<SessaoResposta>(await carregarSessao(db, usuarioId), 201)
})

/** POST /auth/login — valida as credenciais e inicia a sessão. */
authRoutes.post('/login', async (c) => {
  const { email, senha, codigoMfa } = validar(LoginSchema, await corpoJson(c))
  const db = c.env.DB

  const linha = await db
    .prepare(
      `SELECT ${COLUNAS_USUARIO}, senha_hash, senha_salt, totp_secret, totp_ativo FROM usuarios WHERE email = ?`
    )
    .bind(email)
    .first<LinhaUsuarioComSenha & { totp_secret: string | null; totp_ativo: number }>()

  // A verificação roda mesmo sem usuário, para não vazar existência pelo tempo.
  const confere = await verificarSenha(
    senha,
    linha?.senha_hash ?? HASH_FALSO,
    linha?.senha_salt ?? SALT_FALSO
  )

  if (!linha || !confere || linha.ativo !== 1) {
    throw new AppError('CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.', 401)
  }
  if (linha.perfil === PERFIS.ADMIN_PLATAFORMA && linha.totp_ativo === 1) {
    if (!codigoMfa) {
      throw new AppError('MFA_NECESSARIO', 'Informe o código do aplicativo autenticador.', 401)
    }
    if (!linha.totp_secret || !c.env.JWT_SECRET) {
      throw new AppError('MFA_CONFIG_INVALIDA', 'Não foi possível validar o segundo fator.', 500)
    }
    const segredoTotp = await revelarSegredoTotp(linha.totp_secret, c.env.JWT_SECRET)
    if (!(await verificarCodigoTotp(segredoTotp, codigoMfa))) {
      throw new AppError('MFA_INVALIDO', 'Código de autenticação inválido.', 401)
    }
  }

  await db
    .prepare('UPDATE usuarios SET ultimo_acesso_em = ?, atualizado_em = ? WHERE id = ?')
    .bind(agoraIso(), agoraIso(), linha.id)
    .run()

  await iniciarSessao(c, linha.id, linha.loja_id, linha.perfil as Perfil)
  return c.json<SessaoResposta>(await carregarSessao(db, linha.id))
})

/** POST /auth/sair — limpa o cookie de sessão. */
authRoutes.post('/sair', async (c) => {
  const token = lerCookieSessao(c)
  if (token && c.env.JWT_SECRET) {
    const sessao = await lerTokenSessao(token, c.env.JWT_SECRET)
    if (sessao) {
      await c.env.DB.prepare('UPDATE sessoes SET revogado_em = ? WHERE id = ? AND revogado_em IS NULL')
        .bind(agoraIso(), sessao.sid)
        .run()
    }
  }
  limparCookieSessao(c, c.env.ENVIRONMENT)
  return c.json<Mensagem>({ mensagem: 'Sessão encerrada.' })
})

/** GET /auth/sessao — devolve a sessão atual (401 quando não há). */
authRoutes.get('/sessao', exigirSessao, (c) =>
  c.json<SessaoResposta>({
    usuario: c.get('usuario'),
    loja: c.get('usuario').perfil === PERFIS.ADMIN_PLATAFORMA ? null : c.get('loja')
  })
)

/**
 * POST /auth/recuperar-senha — gera um token de uso único. A resposta é sempre a
 * mesma, exista ou não o e-mail, para não revelar quais endereços estão cadastrados.
 */
authRoutes.post('/recuperar-senha', async (c) => {
  const { email } = validar(RecuperarSenhaSchema, await corpoJson(c))
  const db = c.env.DB

  const linha = await db.prepare('SELECT id FROM usuarios WHERE email = ?').bind(email).first<{
    id: string
  }>()

  if (linha) {
    const token = gerarToken()
    const tokenHash = await hashToken(token)
    const expira = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    await db
      .prepare(
        `INSERT INTO tokens (id, usuario_id, tipo, token_hash, expira_em, criado_em)
         VALUES (?, ?, 'recuperacao_senha', ?, ?, ?)`
      )
      .bind(crypto.randomUUID(), linha.id, tokenHash, expira, agoraIso())
      .run()

    await enviarEmail(
      c.env,
      email,
      'Redefinir sua senha no PetLembra',
      `Para criar uma senha nova, abra: ${c.env.APP_URL}/redefinir-senha?token=${token}\nSe não foi você, ignore este e-mail.`
    )

    if (c.env.ENVIRONMENT !== 'production') {
      console.log(
        JSON.stringify({
          nivel: 'info',
          evento: 'recuperacao_senha',
          link: `${c.env.APP_URL}/redefinir-senha?token=${token}`
        })
      )
    }
  }

  return c.json<RecuperarSenhaResposta>({ mensagem: MENSAGEM_RECUPERAR_SENHA })
})

/** POST /auth/redefinir-senha — consome o token e troca a senha. */
authRoutes.post('/redefinir-senha', async (c) => {
  const { token, novaSenha } = validar(RedefinirSenhaSchema, await corpoJson(c))
  const db = c.env.DB
  const tokenHash = await hashToken(token)

  const linha = await db
    .prepare(
      `SELECT id, usuario_id, expira_em, usado_em FROM tokens
       WHERE token_hash = ? AND tipo = 'recuperacao_senha'`
    )
    .bind(tokenHash)
    .first<LinhaToken>()

  if (!linha || linha.usado_em || linha.expira_em <= agoraIso()) {
    throw new AppError('TOKEN_INVALIDO', 'Token inválido ou expirado.', 400)
  }

  const { hash, salt } = await gerarHashSenha(novaSenha)
  const agora = agoraIso()
  await db.batch([
    db
      .prepare('UPDATE usuarios SET senha_hash = ?, senha_salt = ?, atualizado_em = ? WHERE id = ?')
      .bind(hash, salt, agora, linha.usuario_id),
    db.prepare('UPDATE tokens SET usado_em = ? WHERE id = ?').bind(agora, linha.id)
  ])

  return c.json<Mensagem>({ mensagem: 'Senha redefinida com sucesso.' })
})

/** POST /auth/convite — aceita um convite, cria o usuário e inicia a sessão. */
authRoutes.post('/convite', async (c) => {
  const { token, nome, senha } = validar(AceitarConviteSchema, await corpoJson(c))
  const db = c.env.DB
  const tokenHash = await hashToken(token)

  const convite = await db
    .prepare(
      'SELECT id, loja_id, email, perfil, expira_em, usado_em FROM convites WHERE token_hash = ?'
    )
    .bind(tokenHash)
    .first<LinhaConvite>()

  if (!convite || convite.usado_em || convite.expira_em <= agoraIso()) {
    throw new AppError('CONVITE_INVALIDO', 'Convite inválido ou expirado.', 400)
  }

  const existente = await db
    .prepare('SELECT id FROM usuarios WHERE email = ?')
    .bind(convite.email)
    .first()
  if (existente) throw new AppError('EMAIL_EM_USO', 'Este e-mail já está cadastrado.', 409)

  const loja = await db
    .prepare(`SELECT ${COLUNAS_LOJA} FROM lojas WHERE id = ?`)
    .bind(convite.loja_id)
    .first<LinhaLoja>()
  if (!loja) throw new AppError('LOJA_NAO_ENCONTRADA', 'A loja do convite não existe.', 404)
  if (loja.status !== 'ativa') {
    throw new AppError('LOJA_INATIVA', 'A loja está bloqueada ou cancelada.', 403)
  }

  const agora = agoraIso()
  const usuarioId = crypto.randomUUID()
  const { hash, salt } = await gerarHashSenha(senha)
  await db.batch([
    db
      .prepare(
        `INSERT INTO usuarios (id, loja_id, nome, email, senha_hash, senha_salt, perfil, ativo, criado_em, atualizado_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .bind(usuarioId, convite.loja_id, nome, convite.email, hash, salt, convite.perfil, agora, agora),
    db.prepare('UPDATE convites SET usado_em = ? WHERE id = ?').bind(agora, convite.id)
  ])

  await iniciarSessao(c, usuarioId, convite.loja_id, convite.perfil as Perfil)
  return c.json<SessaoResposta>(await carregarSessao(db, usuarioId), 201)
})
