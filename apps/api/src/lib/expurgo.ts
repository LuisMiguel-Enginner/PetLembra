import type { Env } from '../env'

const TABELAS_POR_LOJA = [
  'contatos',
  'ciclos',
  'eventos',
  'modelos_mensagem',
  'animais',
  'tutores',
  'produtos',
  'assinaturas',
  'idempotencia'
] as const

async function removerArquivosDaLoja(env: Env, lojaId: string): Promise<void> {
  const prefixo = `lojas/${lojaId}/`
  let cursor: string | undefined
  do {
    const pagina = await env.BUCKET.list({ prefix: prefixo, cursor })
    if (pagina.objects.length) await env.BUCKET.delete(pagina.objects.map((objeto) => objeto.key))
    cursor = pagina.truncated ? pagina.cursor : undefined
  } while (cursor)
}

/** Expurgo físico após o prazo de retenção, mantendo auditoria técnica anonimizada. */
export async function expurgarLoja(env: Env, lojaId: string): Promise<boolean> {
  const elegivel = await env.DB.prepare(
    `SELECT l.id FROM lojas l
       JOIN exclusoes_agendadas e ON e.loja_id = l.id
      WHERE l.id = ? AND l.status = 'cancelada' AND e.expurgo_em <= ?`
  )
    .bind(lojaId, new Date().toISOString())
    .first<{ id: string }>()
  if (!elegivel) return false

  await removerArquivosDaLoja(env, lojaId)
  const statements = [
    env.DB.prepare(
      `UPDATE auditoria SET loja_id = NULL, usuario_id = NULL WHERE loja_id = ?`
    ).bind(lojaId),
    env.DB.prepare(
      `UPDATE auditoria SET usuario_id = NULL
        WHERE usuario_id IN (SELECT id FROM usuarios WHERE loja_id = ?)`
    ).bind(lojaId),
    env.DB.prepare(
      `DELETE FROM webhooks_asaas
        WHERE assinatura_id_externo IN (
          SELECT assinatura_id_externo FROM assinaturas WHERE loja_id = ?
        )`
    ).bind(lojaId),
    env.DB.prepare(
      `DELETE FROM tokens WHERE usuario_id IN (SELECT id FROM usuarios WHERE loja_id = ?)`
    ).bind(lojaId),
    env.DB.prepare(`DELETE FROM sessoes WHERE usuario_id IN (SELECT id FROM usuarios WHERE loja_id = ?)`).bind(lojaId),
    env.DB.prepare('DELETE FROM convites WHERE loja_id = ?').bind(lojaId),
    ...TABELAS_POR_LOJA.map((tabela) =>
      env.DB.prepare(`DELETE FROM ${tabela} WHERE loja_id = ?`).bind(lojaId)
    ),
    env.DB.prepare('DELETE FROM usuarios WHERE loja_id = ?').bind(lojaId),
    env.DB.prepare('DELETE FROM exclusoes_agendadas WHERE loja_id = ?').bind(lojaId),
    env.DB.prepare('DELETE FROM lojas WHERE id = ?').bind(lojaId)
  ]
  await env.DB.batch(statements)
  return true
}

export async function processarExpurgosPendentes(env: Env): Promise<number> {
  const { results } = await env.DB.prepare(
    `SELECT loja_id AS lojaId FROM exclusoes_agendadas WHERE expurgo_em <= ? ORDER BY expurgo_em`
  )
    .bind(new Date().toISOString())
    .all<{ lojaId: string }>()
  let total = 0
  for (const { lojaId } of results) {
    if (await expurgarLoja(env, lojaId)) total += 1
  }
  return total
}
