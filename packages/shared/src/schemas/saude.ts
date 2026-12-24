import { z } from 'zod'

/** Resposta do endpoint de saúde (GET /api/v1/saude). */
export const SaudeRespostaSchema = z.object({
  ok: z.boolean(),
  servico: z.string().min(1, { message: 'Informe o nome do serviço.' }),
  versao: z.string().min(1, { message: 'Informe a versão do serviço.' }),
  ambiente: z.string().min(1, { message: 'Informe o ambiente (ex.: desenvolvimento, produção).' }),
  dataHora: z.string().datetime({ offset: true, message: 'Data e hora inválida (ISO 8601).' })
})
export type SaudeResposta = z.infer<typeof SaudeRespostaSchema>
