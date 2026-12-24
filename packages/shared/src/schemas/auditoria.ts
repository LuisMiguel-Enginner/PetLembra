import { z } from 'zod'
import { IdSchema } from '../comuns'

export const AuditoriaSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema.optional(),
  usuarioId: IdSchema.optional(),
  acao: z.string().min(1, { message: 'Informe a ação registrada.' }),
  entidade: z.string().min(1, { message: 'Informe a entidade afetada.' }),
  entidadeId: IdSchema.optional(),
  detalhes: z.unknown().optional(),
  criadoEm: z.string().datetime({ offset: true, message: 'Data de criação inválida.' })
})
export type Auditoria = z.infer<typeof AuditoriaSchema>
