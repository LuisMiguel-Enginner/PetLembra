import { z } from 'zod'
import { DataSchema, IdSchema, TelefoneSchema } from '../comuns'
import { CANAIS_MENSAGEM, DIAS_ADIAMENTO, RESULTADOS_CONTATO, valores } from '../constantes'

export const ResultadoContatoSchema = z.enum(valores(RESULTADOS_CONTATO), {
  errorMap: () => ({ message: 'Resultado de contato inválido.' })
})

export const CanalMensagemSchema = z.enum(valores(CANAIS_MENSAGEM), {
  errorMap: () => ({ message: 'Canal de mensagem inválido.' })
})

const AdiadoDiasSchema = z.union([
  z.literal(DIAS_ADIAMENTO[0]),
  z.literal(DIAS_ADIAMENTO[1]),
  z.literal(DIAS_ADIAMENTO[2])
])

export const RegistrarContatoSchema = z
  .object({
    cicloId: IdSchema,
    resultado: ResultadoContatoSchema,
    mensagem: z.string().optional(),
    adiadoDias: AdiadoDiasSchema.optional()
  })
  .superRefine((dados, ctx) => {
    if (dados.resultado === RESULTADOS_CONTATO.ADIADO && dados.adiadoDias === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['adiadoDias'],
        message: 'Informe adiadoDias (1, 3 ou 7) quando o resultado for "adiado".'
      })
    }
    if (dados.resultado !== RESULTADOS_CONTATO.ADIADO && dados.adiadoDias !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['adiadoDias'],
        message: 'adiadoDias só é permitido quando o resultado for "adiado".'
      })
    }
  })
export type RegistrarContato = z.infer<typeof RegistrarContatoSchema>

export const ContatoSchema = z.object({
  id: IdSchema,
  cicloId: IdSchema,
  tutorId: IdSchema,
  animalId: IdSchema,
  produtoId: IdSchema,
  dataContato: DataSchema,
  resultado: ResultadoContatoSchema.optional(),
  tentativa: z.number().int().positive({ message: 'A tentativa deve ser um número positivo.' }),
  voltouAComprar: z.boolean()
})
export type Contato = z.infer<typeof ContatoSchema>

export const ModeloMensagemSchema = z.object({
  id: IdSchema,
  lojaId: IdSchema,
  nome: z.string().min(1, { message: 'Informe o nome do modelo.' }),
  canal: CanalMensagemSchema,
  corpo: z.string().min(1, { message: 'Informe o corpo da mensagem.' }),
  padrao: z.boolean()
})
export type ModeloMensagem = z.infer<typeof ModeloMensagemSchema>

export const CriarModeloMensagemSchema = z.object({
  nome: z.string().min(1, { message: 'Informe o nome do modelo.' }),
  canal: CanalMensagemSchema,
  corpo: z.string().min(1, { message: 'Informe o corpo da mensagem.' }),
  padrao: z.boolean().default(false)
})
export type CriarModeloMensagem = z.infer<typeof CriarModeloMensagemSchema>

export const GerarLinkWhatsappSchema = z.object({
  telefone: TelefoneSchema,
  mensagem: z.string().min(1, { message: 'Informe a mensagem.' })
})
export type GerarLinkWhatsapp = z.infer<typeof GerarLinkWhatsappSchema>

/** Resposta do gerador de link do WhatsApp. */
export const RespostaLinkWhatsappSchema = z.object({
  link: z.string().url({ message: 'Link do WhatsApp inválido.' })
})
export type RespostaLinkWhatsapp = z.infer<typeof RespostaLinkWhatsappSchema>

/** Histórico de contatos de um ciclo. */
export const ListarContatosSchema = z.object({
  cicloId: IdSchema
})
export type ListarContatos = z.infer<typeof ListarContatosSchema>
