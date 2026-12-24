import { z } from 'zod'
import { IdSchema } from '../comuns'
import { PERFIS, valores } from '../constantes'

export const PerfilSchema = z.enum(valores(PERFIS), {
  errorMap: () => ({ message: 'Perfil inválido.' })
})

/** Perfis que podem ser atribuídos via convite (admin da plataforma não é convidável). */
const PerfilConviteSchema = z.enum(
  valores({ DONO: PERFIS.DONO, ATENDENTE: PERFIS.ATENDENTE } as const),
  { errorMap: () => ({ message: 'Perfil de convite inválido (use dono ou atendente).' }) }
)

export const UsuarioSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do usuário.' }),
  email: z.string().email({ message: 'E-mail inválido.' }),
  perfil: PerfilSchema,
  ativo: z.boolean(),
  criadoEm: z.string().datetime({ offset: true, message: 'Data de criação inválida.' }).optional()
})
export type Usuario = z.infer<typeof UsuarioSchema>

export const CriarConviteSchema = z.object({
  email: z.string().email({ message: 'E-mail inválido.' }),
  perfil: PerfilConviteSchema
})
export type CriarConvite = z.infer<typeof CriarConviteSchema>

export const ConviteSchema = z.object({
  id: IdSchema,
  email: z.string().email({ message: 'E-mail inválido.' }),
  perfil: PerfilConviteSchema,
  expiraEm: z.string().datetime({ offset: true, message: 'Data de expiração inválida.' }),
  usadoEm: z.string().datetime({ offset: true, message: 'Data de uso inválida.' }).optional()
})
export type Convite = z.infer<typeof ConviteSchema>
