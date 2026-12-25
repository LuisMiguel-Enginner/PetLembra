import { z } from 'zod'
import { IdSchema, PaginacaoSchema, TelefoneSchema } from '../comuns'

export const TutorSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do tutor.' }),
  telefone: TelefoneSchema,
  email: z.string().email({ message: 'E-mail inválido.' }).optional(),
  consentimento: z.boolean(),
  consentimentoEm: z
    .string()
    .datetime({ offset: true, message: 'Data de consentimento inválida.' })
    .optional(),
  ativo: z.boolean()
})
export type Tutor = z.infer<typeof TutorSchema>

export const CriarTutorSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do tutor.' }),
  telefone: TelefoneSchema,
  email: z.string().email({ message: 'E-mail inválido.' }).optional(),
  consentimento: z.boolean().default(false)
})
export type CriarTutor = z.infer<typeof CriarTutorSchema>

export const AtualizarTutorSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do tutor.' }).optional(),
  telefone: TelefoneSchema.optional(),
  email: z.string().email({ message: 'E-mail inválido.' }).optional(),
  consentimento: z.boolean().optional(),
  ativo: z.boolean().optional()
})
export type AtualizarTutor = z.infer<typeof AtualizarTutorSchema>

export const BuscarTutorSchema = PaginacaoSchema.extend({
  termo: z.string().trim().min(1, { message: 'Informe o termo de busca.' })
})
export type BuscarTutor = z.infer<typeof BuscarTutorSchema>

/** Listagem de tutores: paginada e com busca opcional por nome ou telefone. */
export const ListarTutoresSchema = PaginacaoSchema.extend({
  termo: z.string().trim().min(1).optional()
})
export type ListarTutores = z.infer<typeof ListarTutoresSchema>
