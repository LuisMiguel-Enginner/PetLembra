import { z } from 'zod'
import { DataSchema, IdSchema } from '../comuns'
import { DURACAO_MAX_DIAS, DURACAO_MIN_DIAS, STATUS_CICLO, valores } from '../constantes'

export const StatusCicloSchema = z.enum(valores(STATUS_CICLO), {
  errorMap: () => ({ message: 'Status de ciclo inválido (use aberto ou encerrado).' })
})

export const CicloSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  animalId: IdSchema,
  produtoId: IdSchema,
  dataCompra: DataSchema,
  duracaoDias: z.number().int().min(DURACAO_MIN_DIAS).max(DURACAO_MAX_DIAS),
  vencimento: DataSchema,
  dataContato: DataSchema,
  status: StatusCicloSchema,
  progresso: z
    .number()
    .min(0, { message: 'O progresso não pode ser menor que 0.' })
    .max(1, { message: 'O progresso não pode ser maior que 1.' })
})
export type Ciclo = z.infer<typeof CicloSchema>
