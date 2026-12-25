import { z } from 'zod'
import { DataSchema, TelefoneSchema } from '../comuns'
import { DURACAO_MAX_DIAS, DURACAO_MIN_DIAS, TIPOS_PRODUTO, valores } from '../constantes'

export const TipoProdutoImportacaoSchema = z.enum(valores(TIPOS_PRODUTO), {
  errorMap: () => ({ message: 'Tipo de produto inválido (use racao ou padrao).' })
})

/** Uma linha do CSV de importação de histórico de compras. */
export const LinhaCsvSchema = z.object({
  tutor: z.string().min(1, { message: 'Informe o nome do tutor.' }),
  telefone: TelefoneSchema,
  animal: z.string().min(1, { message: 'Informe o nome do animal.' }),
  produto: z.string().min(1, { message: 'Informe o nome do produto.' }),
  tipo: TipoProdutoImportacaoSchema,
  dataCompra: DataSchema,
  duracaoDias: z.number().int().min(DURACAO_MIN_DIAS).max(DURACAO_MAX_DIAS).optional()
})
export type LinhaCsv = z.infer<typeof LinhaCsvSchema>

export const ErroLinhaSchema = z.object({
  linha: z.number().int().positive({ message: 'O número da linha deve ser positivo.' }),
  campo: z.string().optional(),
  mensagem: z.string().min(1, { message: 'Informe a mensagem de erro.' })
})
export type ErroLinha = z.infer<typeof ErroLinhaSchema>

/** Prévia da importação: linhas válidas e os erros encontrados por linha. */
export const PreviaImportacaoSchema = z.object({
  totalLinhas: z.number().int().nonnegative(),
  linhasValidas: z.array(LinhaCsvSchema),
  erros: z.array(ErroLinhaSchema)
})
export type PreviaImportacao = z.infer<typeof PreviaImportacaoSchema>

/** Corpo da prévia: o conteúdo do CSV enviado como texto. */
export const ImportarCsvSchema = z.object({
  csv: z.string().min(1, { message: 'Envie o conteúdo do CSV.' })
})
export type ImportarCsv = z.infer<typeof ImportarCsvSchema>

/**
 * Confirmação da importação. O cliente reenvia as linhas já validadas na prévia
 * (a API não guarda o CSV em parte alguma) e o servidor garante que reimportar
 * não duplica nada.
 */
export const ConfirmarImportacaoSchema = z.object({
  confirmar: z.literal(true, {
    errorMap: () => ({ message: 'Confirme a importação para continuar.' })
  }),
  linhas: z.array(LinhaCsvSchema).min(1, { message: 'Nenhuma linha válida para importar.' })
})
export type ConfirmarImportacao = z.infer<typeof ConfirmarImportacaoSchema>

/** Resumo do que a importação criou ou reaproveitou. */
export const ResultadoImportacaoSchema = z.object({
  tutoresCriados: z.number().int().nonnegative(),
  animaisCriados: z.number().int().nonnegative(),
  produtosCriados: z.number().int().nonnegative(),
  comprasImportadas: z.number().int().nonnegative(),
  comprasIgnoradas: z.number().int().nonnegative()
})
export type ResultadoImportacao = z.infer<typeof ResultadoImportacaoSchema>
