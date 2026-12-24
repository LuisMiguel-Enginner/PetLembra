import { z } from 'zod'
import { DataSchema, IdSchema } from '../comuns'
import { NATUREZAS_EVENTO, TIPOS_EVENTO, valores } from '../constantes'

export const TipoEventoSchema = z.enum(valores(TIPOS_EVENTO), {
  errorMap: () => ({ message: 'Tipo de evento inválido (use compra ou aplicacao).' })
})

export const NaturezaEventoSchema = z.enum(valores(NATUREZAS_EVENTO), {
  errorMap: () => ({ message: 'Natureza de evento inválida.' })
})

/**
 * Corpo de criação de evento.
 * A API deve receber o cabeçalho `Idempotency-Key` (UUID por requisição) para
 * evitar duplicidade em reenvios; a mesma chave não deve gerar dois eventos.
 */
export const CriarEventoSchema = z.object({
  animalId: IdSchema,
  produtoId: IdSchema,
  tipo: TipoEventoSchema,
  data: DataSchema,
  quantidade: z.number().int().positive({ message: 'A quantidade deve ser positiva.' }).optional(),
  valorCentavos: z
    .number()
    .int()
    .nonnegative({ message: 'O valor em centavos não pode ser negativo.' })
    .optional(),
  observacoes: z.string().optional()
})
export type CriarEvento = z.infer<typeof CriarEventoSchema>

/** Correção: cria um novo evento que substitui o original, referenciando-o. */
export const CorrigirEventoSchema = CriarEventoSchema.extend({
  eventoOrigemId: IdSchema
})
export type CorrigirEvento = z.infer<typeof CorrigirEventoSchema>

/** Estorno: anula um evento existente, com motivo opcional. */
export const EstornarEventoSchema = z.object({
  eventoOrigemId: IdSchema,
  motivo: z.string().optional()
})
export type EstornarEvento = z.infer<typeof EstornarEventoSchema>

export const EventoSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  animalId: IdSchema,
  produtoId: IdSchema,
  tipo: TipoEventoSchema,
  natureza: NaturezaEventoSchema,
  data: DataSchema,
  quantidade: z.number().int().positive().optional(),
  valorCentavos: z.number().int().nonnegative().optional(),
  observacoes: z.string().optional(),
  eventoOrigemId: IdSchema.optional()
})
export type Evento = z.infer<typeof EventoSchema>
