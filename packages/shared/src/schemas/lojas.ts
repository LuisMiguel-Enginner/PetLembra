import { z } from 'zod'
import { IdSchema, TelefoneSchema } from '../comuns'
import { ANTECEDENCIA_PADRAO_DIAS, STATUS_LOJA, valores } from '../constantes'

/** Cor no formato hexadecimal #RRGGBB. */
const CorHexSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, { message: 'Cor inválida: use o formato #RRGGBB.' })

export const LojaSchema = z.object({
  id: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome da loja.' }),
  cnpj: z.string().optional(),
  telefone: TelefoneSchema.optional(),
  email: z.string().email({ message: 'E-mail inválido.' }).optional(),
  antecedenciaDias: z
    .number()
    .int()
    .min(1)
    .max(30, { message: 'A antecedência deve estar entre 1 e 30 dias.' })
    .default(ANTECEDENCIA_PADRAO_DIAS),
  corBase: CorHexSchema,
  corAcao: CorHexSchema,
  logoUrl: z.string().url({ message: 'URL do logo inválida.' }).optional(),
  status: z.enum(valores(STATUS_LOJA))
})
export type Loja = z.infer<typeof LojaSchema>

export const AtualizarLojaSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome da loja.' }).optional(),
  cnpj: z.string().max(20, { message: 'CNPJ inválido.' }).optional(),
  telefone: TelefoneSchema.optional(),
  email: z.string().email({ message: 'E-mail inválido.' }).optional(),
  antecedenciaDias: z
    .number()
    .int()
    .min(1)
    .max(30, { message: 'A antecedência deve estar entre 1 e 30 dias.' })
    .optional(),
  corBase: CorHexSchema.optional(),
  corAcao: CorHexSchema.optional()
})
export type AtualizarLoja = z.infer<typeof AtualizarLojaSchema>

/** URL pública do logo após o envio para o R2. */
export const RespostaLogoSchema = z.object({
  logoUrl: z.string().url({ message: 'URL do logo inválida.' })
})
export type RespostaLogo = z.infer<typeof RespostaLogoSchema>
