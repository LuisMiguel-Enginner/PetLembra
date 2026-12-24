import { z } from 'zod'
import { DataSchema } from '../comuns'

export const PeriodoSchema = z
  .object({
    de: DataSchema,
    ate: DataSchema
  })
  .refine((periodo) => periodo.de <= periodo.ate, {
    path: ['ate'],
    message: 'A data inicial não pode ser posterior à data final.'
  })
export type Periodo = z.infer<typeof PeriodoSchema>

export const RelatorioResumoSchema = z.object({
  avisados: z.number().int().nonnegative({ message: 'O total de avisados não pode ser negativo.' }),
  voltaram: z.number().int().nonnegative({ message: 'O total de retornos não pode ser negativo.' }),
  taxa: z
    .number()
    .min(0, { message: 'A taxa não pode ser menor que 0.' })
    .max(1, { message: 'A taxa não pode ser maior que 1.' }),
  periodo: PeriodoSchema
})
export type RelatorioResumo = z.infer<typeof RelatorioResumoSchema>
