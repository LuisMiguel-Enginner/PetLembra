import type { Loja, Usuario } from '@petlembra/shared'
import type { Env } from './env'

/** Dados da sessão autenticada, injetados no contexto pela middleware de autenticação. */
export interface Variaveis {
  usuario: Usuario
  loja: Loja
  sessaoId: string
}

/** Ambiente padrão das aplicações Hono da API (bindings + variáveis de contexto). */
export type AppEnv = { Bindings: Env; Variables: Variaveis }
