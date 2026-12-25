import { z } from 'zod'
import { IdSchema } from '../comuns'
import { AnimalSchema } from './animais'
import { TutorSchema } from './tutores'

/** Solicitação de exportação dos dados pessoais de um titular (LGPD - acesso). */
export const ExportarLgpdSchema = z.object({
  tutorId: IdSchema
})
export type ExportarLgpd = z.infer<typeof ExportarLgpdSchema>

/** Solicitação de interrupção do contato: revoga o consentimento do titular (LGPD - oposição). */
export const PararContatoLgpdSchema = z.object({
  tutorId: IdSchema
})
export type PararContatoLgpd = z.infer<typeof PararContatoLgpdSchema>

/** Exportação dos dados pessoais de um titular (LGPD - direito de acesso). */
export const ExportacaoLgpdSchema = z.object({
  tutor: TutorSchema,
  animais: z.array(AnimalSchema),
  exportadoEm: z.string().datetime({ offset: true, message: 'Data de exportação inválida.' })
})
export type ExportacaoLgpd = z.infer<typeof ExportacaoLgpdSchema>

/** Solicitação de exclusão dos dados pessoais de um titular (LGPD - direito de eliminação). */
export const ExcluirDadosPessoaisSchema = z.object({
  confirmar: z.literal(true, {
    errorMap: () => ({ message: 'Confirme a exclusão para continuar.' })
  }),
  tutorId: IdSchema
})
export type ExcluirDadosPessoais = z.infer<typeof ExcluirDadosPessoaisSchema>
