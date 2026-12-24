import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { sign, verify } from 'hono/jwt'
import type { Perfil } from '@petlembra/shared'
import { AppError } from './errors'

/** Nome do cookie que carrega o JWT da sessão. */
export const NOME_COOKIE_SESSAO = 'petlembra_sessao'
const VALIDADE_SEGUNDOS = 60 * 60 * 24 * 7 // 7 dias

export interface DadosSessao {
  /** id do usuário autenticado. */
  sub: string
  lojaId: string
  perfil: Perfil
}

/** Devolve o segredo JWT ou falha fechado quando ele não está configurado. */
export function segredoObrigatorio(segredo?: string): string {
  if (!segredo) {
    throw new AppError('CONFIG_AUSENTE', 'Servidor sem segredo de sessão configurado.', 500)
  }
  return segredo
}

export function ehProducao(ambiente: string): boolean {
  return ambiente === 'production'
}

/** Assina o JWT da sessão (HS256) com validade de 7 dias. */
export async function assinarTokenSessao(dados: DadosSessao, segredo: string): Promise<string> {
  const agora = Math.floor(Date.now() / 1000)
  return sign(
    {
      sub: dados.sub,
      lojaId: dados.lojaId,
      perfil: dados.perfil,
      iat: agora,
      exp: agora + VALIDADE_SEGUNDOS
    },
    segredo,
    'HS256'
  )
}

/** Valida o JWT e devolve os dados da sessão; `null` quando inválido ou expirado. */
export async function lerTokenSessao(token: string, segredo: string): Promise<DadosSessao | null> {
  try {
    const conteudo = (await verify(token, segredo, 'HS256')) as Record<string, unknown>
    const { sub, lojaId, perfil } = conteudo
    if (typeof sub !== 'string' || typeof lojaId !== 'string' || typeof perfil !== 'string') {
      return null
    }
    return { sub, lojaId, perfil: perfil as Perfil }
  } catch {
    return null
  }
}

export function lerCookieSessao(c: Context): string | null {
  return getCookie(c, NOME_COOKIE_SESSAO) ?? null
}

/** Grava o cookie de sessão: HttpOnly, Secure em produção e SameSite=Lax. */
export function definirCookieSessao(c: Context, token: string, ambiente: string): void {
  setCookie(c, NOME_COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: ehProducao(ambiente),
    sameSite: 'Lax',
    path: '/',
    maxAge: VALIDADE_SEGUNDOS
  })
}

export function limparCookieSessao(c: Context, ambiente: string): void {
  deleteCookie(c, NOME_COOKIE_SESSAO, {
    path: '/',
    secure: ehProducao(ambiente),
    sameSite: 'Lax'
  })
}
