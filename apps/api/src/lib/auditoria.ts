import type { Env } from '../env'

/**
 * Dados de um registro de auditoria. NUNCA inclua nome, telefone ou e-mail:
 * a auditoria guarda apenas dados técnicos (ids, ação, entidade e contexto).
 */
export interface DadosAuditoria {
  lojaId?: string
  usuarioId?: string
  acao: string
  entidade: string
  entidadeId?: string
  detalhes?: Record<string, unknown>
}

/** Grava uma linha de auditoria em `auditoria`. */
export async function registrarAuditoria(db: Env['DB'], dados: DadosAuditoria): Promise<void> {
  await db
    .prepare(
      `INSERT INTO auditoria (id, loja_id, usuario_id, acao, entidade, entidade_id, detalhes, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      dados.lojaId ?? null,
      dados.usuarioId ?? null,
      dados.acao,
      dados.entidade,
      dados.entidadeId ?? null,
      dados.detalhes ? JSON.stringify(dados.detalhes) : null,
      new Date().toISOString()
    )
    .run()
}
