import { z } from 'zod'
import { DataSchema, IdSchema } from '../comuns'
import { STATUS_ASSINATURA, valores } from '../constantes'

export const StatusAssinaturaSchema = z.enum(valores(STATUS_ASSINATURA), {
  errorMap: () => ({ message: 'Status de assinatura inválido.' })
})

export const AssinaturaSchema = z.object({
  id: IdSchema,
  status: StatusAssinaturaSchema,
  plano: z.string().min(1, { message: 'Informe o plano.' }),
  valorCentavos: z
    .number()
    .int()
    .nonnegative({ message: 'O valor em centavos não pode ser negativo.' }),
  trialAte: DataSchema.optional(),
  proximoVencimento: DataSchema.optional()
})
export type Assinatura = z.infer<typeof AssinaturaSchema>

export const EscolherPlanoSchema = z.object({
  plano: z.string().min(1, { message: 'Informe o plano desejado.' })
})
export type EscolherPlano = z.infer<typeof EscolherPlanoSchema>
