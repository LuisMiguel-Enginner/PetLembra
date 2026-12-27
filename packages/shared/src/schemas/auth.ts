import { z } from 'zod'
import { LojaSchema } from './lojas'
import { UsuarioSchema } from './usuarios'

const EmailSchema = z.string().trim().email({ message: 'E-mail inválido.' })
const SenhaSchema = z.string().min(8, { message: 'A senha deve ter ao menos 8 caracteres.' })

export const LoginSchema = z.object({
  email: EmailSchema,
  senha: z.string().min(1, { message: 'Informe a senha.' }),
  codigoMfa: z.string().regex(/^\d{6}$/, { message: 'Informe o código de 6 dígitos.' }).optional()
})
export type Login = z.infer<typeof LoginSchema>

export const CadastroLojaSchema = z.object({
  nomeLoja: z.string().min(1, { message: 'Informe o nome da loja.' }),
  nome: z.string().min(1, { message: 'Informe o nome do responsável.' }),
  email: EmailSchema,
  senha: SenhaSchema
})
export type CadastroLoja = z.infer<typeof CadastroLojaSchema>

export const RecuperarSenhaSchema = z.object({
  email: EmailSchema
})
export type RecuperarSenha = z.infer<typeof RecuperarSenhaSchema>

/**
 * Resposta genérica da recuperação de senha: idêntica exista ou não o e-mail,
 * para não revelar quais endereços estão cadastrados.
 */
export const RecuperarSenhaRespostaSchema = z.object({
  mensagem: z.string()
})
export type RecuperarSenhaResposta = z.infer<typeof RecuperarSenhaRespostaSchema>

/** Mensagem única devolvida pela recuperação de senha, independentemente do e-mail. */
export const MENSAGEM_RECUPERAR_SENHA =
  'Se este e-mail estiver cadastrado, enviaremos as instruções de recuperação.'

export const RedefinirSenhaSchema = z.object({
  token: z.string().min(1, { message: 'Informe o token de redefinição.' }),
  novaSenha: SenhaSchema
})
export type RedefinirSenha = z.infer<typeof RedefinirSenhaSchema>

/** Sessão autenticada. `loja` é nula para o administrador da plataforma. */
export const SessaoRespostaSchema = z.object({
  usuario: UsuarioSchema,
  loja: LojaSchema.nullable()
})
export type SessaoResposta = z.infer<typeof SessaoRespostaSchema>
