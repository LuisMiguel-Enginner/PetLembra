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

/**
 * Convite recém-criado. O `link` carrega o token de uso único (o servidor guarda
 * apenas o hash) e deve ser enviado ao convidado pela loja.
 */
export const ConviteCriadoSchema = z.object({
  convite: ConviteSchema,
  link: z.string().url({ message: 'Link do convite inválido.' })
})
export type ConviteCriado = z.infer<typeof ConviteCriadoSchema>

/** Aceite do convite: o convidado informa o nome e define a própria senha. */
export const AceitarConviteSchema = z.object({
  token: z.string().min(1, { message: 'Informe o token do convite.' }),
  nome: z.string().min(1, { message: 'Informe o seu nome.' }),
  senha: z.string().min(8, { message: 'A senha deve ter ao menos 8 caracteres.' })
})
export type AceitarConvite = z.infer<typeof AceitarConviteSchema>

/** Validade padrão de um convite, em dias. */
export const DIAS_VALIDADE_CONVITE = 7
