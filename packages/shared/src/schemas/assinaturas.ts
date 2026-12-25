import { z } from 'zod'
import { DataSchema, IdSchema } from '../comuns'
import { PLANOS, STATUS_ASSINATURA, valores } from '../constantes'

export const StatusAssinaturaSchema = z.enum(valores(STATUS_ASSINATURA), {
  errorMap: () => ({ message: 'Status de assinatura inválido.' })
})

export const PlanoSchema = z.enum(valores(PLANOS), {
  errorMap: () => ({ message: 'Plano inválido.' })
})

export const AssinaturaSchema = z.object({
  id: IdSchema,
  status: StatusAssinaturaSchema,
  plano: PlanoSchema,
  valorCentavos: z
    .number()
    .int()
    .nonnegative({ message: 'O valor em centavos não pode ser negativo.' }),
  trialAte: DataSchema.optional(),
  proximoVencimento: DataSchema.optional()
})
export type Assinatura = z.infer<typeof AssinaturaSchema>

export const EscolherPlanoSchema = z.object({
  plano: PlanoSchema
})
export type EscolherPlano = z.infer<typeof EscolherPlanoSchema>

/**
 * Eventos do Asaas que mudam o estado da assinatura. O `id` do evento é usado
 * como chave de idempotência (a entrega do Asaas é "ao menos uma vez").
 */
export const EVENTOS_ASSINATURA = {
  PAGAMENTO_RECEBIDO: 'PAYMENT_RECEIVED',
  PAGAMENTO_VENCIDO: 'PAYMENT_OVERDUE',
  ASSINATURA_CANCELADA: 'SUBSCRIPTION_DELETED'
} as const
export type EventoAssinatura = (typeof EVENTOS_ASSINATURA)[keyof typeof EVENTOS_ASSINATURA]

/**
 * Notificação do webhook do Asaas. Campos extras são aceitos (`passthrough`),
 * pois o Asaas pode incluir novos atributos sem aviso prévio.
 */
export const WebhookAsaasSchema = z
  .object({
    id: z.string().min(1, { message: 'Evento sem identificador.' }),
    event: z.string().min(1, { message: 'Evento sem tipo.' }),
    payment: z
      .object({
        id: z.string().min(1, { message: 'Cobrança sem identificador.' }),
        customer: z.string().optional(),
        subscription: z.string().optional(),
        status: z.string().optional(),
        value: z.number().optional(),
        dueDate: z.string().optional()
      })
      .passthrough()
      .optional()
  })
  .passthrough()
export type WebhookAsaas = z.infer<typeof WebhookAsaasSchema>
