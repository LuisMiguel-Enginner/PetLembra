import { z } from 'zod'
import { IdSchema } from '../comuns'
import { DURACAO_MAX_DIAS, DURACAO_MIN_DIAS, TIPOS_PRODUTO, valores } from '../constantes'

export const TipoProdutoSchema = z.enum(valores(TIPOS_PRODUTO), {
  errorMap: () => ({ message: 'Tipo de produto inválido (use racao ou padrao).' })
})

const DuracaoDiasSchema = z
  .number()
  .int({ message: 'A duração em dias deve ser um número inteiro.' })
  .min(DURACAO_MIN_DIAS, { message: `A duração mínima é ${DURACAO_MIN_DIAS} dia.` })
  .max(DURACAO_MAX_DIAS, { message: `A duração máxima é ${DURACAO_MAX_DIAS} dias.` })

export const ProdutoSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do produto.' }),
  tipo: TipoProdutoSchema,
  duracaoDias: DuracaoDiasSchema,
  ativo: z.boolean()
})
export type Produto = z.infer<typeof ProdutoSchema>

export const CriarProdutoSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do produto.' }),
  tipo: TipoProdutoSchema,
  duracaoDias: DuracaoDiasSchema
})
export type CriarProduto = z.infer<typeof CriarProdutoSchema>

export const AtualizarProdutoSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do produto.' }).optional(),
  tipo: TipoProdutoSchema.optional(),
  duracaoDias: DuracaoDiasSchema.optional(),
  ativo: z.boolean().optional()
})
export type AtualizarProduto = z.infer<typeof AtualizarProdutoSchema>
