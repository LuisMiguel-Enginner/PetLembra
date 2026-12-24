import type { Context } from 'hono'
import type { z } from 'zod'
import { validacao } from './errors'

/** Valida `dados` com um schema Zod e devolve detalhes de erro por campo em `{ campos }`. */
export function validar<T extends z.ZodTypeAny>(schema: T, dados: unknown): z.infer<T> {
  const resultado = schema.safeParse(dados)
  if (!resultado.success) {
    const campos: Record<string, string> = {}
    for (const problema of resultado.error.issues) {
      const caminho = problema.path.join('.') || '_'
      if (!campos[caminho]) campos[caminho] = problema.message
    }
    throw validacao({ campos })
  }
  return resultado.data
}

/** Lê o corpo JSON da requisição; falha com 422 quando ele é inválido. */
export async function corpoJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    throw validacao({ campos: { _: 'Corpo da requisição inválido.' } })
  }
}

/** Instante atual em ISO 8601 UTC. */
export function agoraIso(): string {
  return new Date().toISOString()
}
