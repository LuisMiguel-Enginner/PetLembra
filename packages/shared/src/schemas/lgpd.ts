import { z } from 'zod'
import { IdSchema } from '../comuns'
import { AnimalSchema } from './animais'
import { TutorSchema } from './tutores'

/** Exportação dos dados pessoais de um titular (LGPD - direito de acesso). */
export const ExportacaoLgpdSchema = z.object({
  tutor: TutorSchema,
  animais: z.array(AnimalSchema),
  exportadoEm: z.string().datetime({ offset: true, message: 'Data de exportação inválida.' })
})
export type ExportacaoLgpd = z.infer<typeof ExportacaoLgpdSchema>

/** Solicitação de exclusão dos dados pessoais de um titular (LGPD - direito de eliminação). */
export const ExcluirDadosPessoaisSchema = z.object({
  confirmar: z.boolean(),
  tutorId: IdSchema
})
export type ExcluirDadosPessoais = z.infer<typeof ExcluirDadosPessoaisSchema>
