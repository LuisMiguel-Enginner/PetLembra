import { z } from 'zod'
import { IdSchema } from '../comuns'
import { STATUS_ASSINATURA, STATUS_LOJA, valores } from '../constantes'

export const StatusLojaSchema = z.enum(valores(STATUS_LOJA), {
  errorMap: () => ({ message: 'Status de loja inválido.' })
})

export const StatusAssinaturaPlataformaSchema = z.enum(valores(STATUS_ASSINATURA), {
  errorMap: () => ({ message: 'Status de assinatura inválido.' })
})

export const LojaPlataformaSchema = z.object({
  id: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome da loja.' }),
  emailDono: z.string().email().nullable(),
  status: StatusLojaSchema,
  /** Status da assinatura; nulo quando a loja ainda não tem assinatura. */
  assinatura: StatusAssinaturaPlataformaSchema.nullable(),
  usuariosAtivos: z.number().int().nonnegative(),
  animaisAtivos: z.number().int().nonnegative(),
  plano: z.string().nullable().optional(),
  valorCentavos: z.number().nullable().optional(),
  trialAte: z.string().nullable().optional(),
  proximoVencimento: z.string().nullable().optional(),
  bloqueioOrigem: z.string().nullable().optional(),
  criadoEm: z.string().datetime({ offset: true, message: 'Data de criação inválida.' })
})
export type LojaPlataforma = z.infer<typeof LojaPlataformaSchema>

export const BloquearLojaSchema = z.object({
  motivo: z.string().optional()
})
export type BloquearLoja = z.infer<typeof BloquearLojaSchema>

export const ListaLojasPlataformaSchema = z.object({
  lojas: z.array(LojaPlataformaSchema)
})
export type ListaLojasPlataforma = z.infer<typeof ListaLojasPlataformaSchema>
