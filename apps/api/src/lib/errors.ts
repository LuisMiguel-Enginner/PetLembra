import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

/** Corpo de erro padronizado da API. Nunca inclui stack trace. */
export interface CorpoErro {
  erro: {
    codigo: string
    mensagem: string
    detalhes?: unknown
  }
}

/**
 * Erro de domínio da aplicação. Carrega um código estável, uma mensagem
 * segura para o cliente e o status HTTP correspondente.
 */
export class AppError extends Error {
  readonly codigo: string
  readonly mensagem: string
  readonly status: ContentfulStatusCode
  readonly detalhes?: unknown

  constructor(
    codigo: string,
    mensagem: string,
    status: ContentfulStatusCode = 400,
    detalhes?: unknown
  ) {
    super(mensagem)
    this.name = 'AppError'
    this.codigo = codigo
    this.mensagem = mensagem
    this.status = status
    this.detalhes = detalhes
  }
}

/** Atalhos comuns. */
export const naoAutenticado = (mensagem = 'Sessão ausente ou inválida.') =>
  new AppError('NAO_AUTENTICADO', mensagem, 401)

export const semPermissao = (mensagem = 'Você não tem permissão para esta ação.') =>
  new AppError('SEM_PERMISSAO', mensagem, 403)

export const naoEncontrado = (mensagem = 'Registro não encontrado.') =>
  new AppError('NAO_ENCONTRADO', mensagem, 404)

export const validacao = (detalhes: unknown, mensagem = 'Dados inválidos.') =>
  new AppError('VALIDACAO', mensagem, 422, detalhes)

/**
 * Tratador global de erros do Hono. Sempre responde JSON no formato `{ erro }`.
 * Erros inesperados são registrados no console sem dados pessoais e sem stack
 * trace exposta ao cliente.
 */
export async function tratarErro(err: Error, c: Context): Promise<Response> {
  if (err instanceof AppError) {
    if (err.status >= 500 && c.env?.DB) {
      try {
        await c.env.DB.prepare(
          'INSERT INTO erros_api (id, status, rota, criado_em) VALUES (?, ?, ?, ?)'
        )
          .bind(crypto.randomUUID(), err.status, new URL(c.req.url).pathname, new Date().toISOString())
          .run()
      } catch (falhaLog) {
        console.error(JSON.stringify({ nivel: 'erro', evento: 'registrar_erro_api', mensagem: falhaLog instanceof Error ? falhaLog.message : 'falha' }))
      }
    }
    return c.json<CorpoErro>(
      { erro: { codigo: err.codigo, mensagem: err.mensagem, detalhes: err.detalhes } },
      err.status
    )
  }

  if (err instanceof HTTPException) {
    return c.json<CorpoErro>({ erro: { codigo: 'ERRO_HTTP', mensagem: err.message } }, err.status)
  }

  // Log estruturado, sem nome, telefone, e-mail ou stack trace do cliente.
  console.error(
    JSON.stringify({
      nivel: 'erro',
      nome: err.name,
      mensagem: err.message,
      rota: new URL(c.req.url).pathname
    })
  )
  if (c.env?.DB) {
    try {
      await c.env.DB.prepare(
        'INSERT INTO erros_api (id, status, rota, criado_em) VALUES (?, ?, ?, ?)'
      )
        .bind(crypto.randomUUID(), 500, new URL(c.req.url).pathname, new Date().toISOString())
        .run()
    } catch (falhaLog) {
      console.error(JSON.stringify({ nivel: 'erro', evento: 'registrar_erro_api', mensagem: falhaLog instanceof Error ? falhaLog.message : 'falha' }))
    }
  }

  return c.json<CorpoErro>(
    { erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor.' } },
    500
  )
}
