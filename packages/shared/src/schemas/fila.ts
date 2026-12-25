import { z } from 'zod'
import { DataSchema } from '../comuns'
import { ESTADOS_PLAQUETA, valores } from '../constantes'
import { AnimalSchema } from './animais'
import { CicloSchema } from './ciclos'
import { ProdutoSchema } from './produtos'
import { TutorSchema } from './tutores'

export const EstadoPlaquetaSchema = z.enum(valores(ESTADOS_PLAQUETA), {
  errorMap: () => ({ message: 'Estado da plaqueta inválido.' })
})

/** Item que aparece na fila de chamadas do dia. */
export const ItemFilaSchema = z.object({
  ciclo: CicloSchema,
  animal: AnimalSchema,
  tutor: TutorSchema,
  produto: ProdutoSchema,
  estadoPlaqueta: EstadoPlaquetaSchema,
  dataContato: DataSchema
})
export type ItemFila = z.infer<typeof ItemFilaSchema>

export const DiaReguaSchema = z.object({
  data: DataSchema,
  quantidade: z.number().int().nonnegative({ message: 'A quantidade não pode ser negativa.' })
})
export type DiaRegua = z.infer<typeof DiaReguaSchema>

/** Régua de uma semana: exatamente sete dias, cada um com sua contagem. */
export const ReguaSemanaSchema = z.object({
  dias: z
    .array(DiaReguaSchema)
    .length(7, { message: 'A régua da semana deve conter exatamente sete dias.' })
})
export type ReguaSemana = z.infer<typeof ReguaSemanaSchema>

/** Resposta da fila do dia: itens a chamar (atrasados primeiro) e a régua. */
export const RespostaFilaSchema = z.object({
  itens: z.array(ItemFilaSchema),
  regua: ReguaSemanaSchema,
  total: z.number().int().nonnegative({ message: 'O total não pode ser negativo.' })
})
export type RespostaFila = z.infer<typeof RespostaFilaSchema>

/** Consulta da fila: dia desejado (padrão: hoje, em America/Sao_Paulo). */
export const ConsultaFilaSchema = z.object({
  data: DataSchema.optional()
})
export type ConsultaFila = z.infer<typeof ConsultaFilaSchema>
