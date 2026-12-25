import { z } from 'zod'
import { PAGINACAO_MAX, valores } from './constantes'

export const IdSchema = z.string().uuid({ message: 'Identificador inválido (esperado UUID).' })
export type Id = z.infer<typeof IdSchema>

const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/

/** Data no formato AAAA-MM-DD, validando que a data existe no calendário. */
export const DataSchema = z
  .string()
  .regex(REGEX_DATA, { message: 'Data deve estar no formato AAAA-MM-DD.' })
  .refine(
    (valor) => {
      const [ano, mes, dia] = valor.split('-').map(Number)
      if (ano === undefined || mes === undefined || dia === undefined) return false
      if (mes < 1 || mes > 12 || dia < 1) return false
      const data = new Date(Date.UTC(ano, mes - 1, dia))
      return (
        data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
      )
    },
    { message: 'Data inválida.' }
  )
export type Data = z.infer<typeof DataSchema>

/** Telefone brasileiro: aceita máscara e normaliza para o formato +55DDNNNNNNNNN. */
export const TelefoneSchema = z
  .string()
  .trim()
  .transform((valor) => valor.replace(/\D/g, ''))
  .refine(
    (digitos) => {
      if (digitos.length === 10 || digitos.length === 11) return true
      return (digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')
    },
    { message: 'Telefone inválido: informe DDD e 8 ou 9 dígitos.' }
  )
  .transform((digitos) =>
    digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos
  )
  .transform((digitos) => `+${digitos}`)
export type Telefone = z.infer<typeof TelefoneSchema>

export const PaginacaoSchema = z.object({
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce
    .number()
    .int()
    .positive()
    .max(PAGINACAO_MAX, { message: `No máximo ${PAGINACAO_MAX} itens por página.` })
    .default(20)
})
export type Paginacao = z.infer<typeof PaginacaoSchema>

/** Forma genérica de qualquer listagem paginada. */
export interface RespostaPaginada<T> {
  itens: T[]
  total: number
  pagina: number
  porPagina: number
  totalPaginas: number
}

export const CorpoErroSchema = z.object({
  erro: z.object({
    codigo: z.string(),
    mensagem: z.string(),
    detalhes: z.unknown().optional()
  })
})
export type CorpoErro = z.infer<typeof CorpoErroSchema>

/** Resposta genérica que devolve apenas uma mensagem ao usuário. */
export const MensagemSchema = z.object({
  mensagem: z.string()
})
export type Mensagem = z.infer<typeof MensagemSchema>

export const SEXOS_ANIMAL = {
  MACHO: 'macho',
  FEMEA: 'femea',
  INDEFINIDO: 'indefinido'
} as const
export type SexoAnimal = (typeof SEXOS_ANIMAL)[keyof typeof SEXOS_ANIMAL]

export const SexoAnimalSchema = z.enum(valores(SEXOS_ANIMAL))

export const PORTES = {
  PEQUENO: 'pequeno',
  MEDIO: 'medio',
  GRANDE: 'grande'
} as const
export type Porte = (typeof PORTES)[keyof typeof PORTES]

/** Porte do animal; campo opcional nos cadastros (use `.optional()` no campo). */
export const PorteSchema = z.enum(valores(PORTES))

/**
 * Monta o link `wa.me` do WhatsApp a partir do telefone (formato +55...) e da
 * mensagem. Nada é enviado automaticamente: a pessoa revisa e abre o link.
 */
export function montarLinkWhatsapp(telefone: string, mensagem: string): string {
  const digitos = telefone.replace(/\D/g, '')
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensagem)}`
}
