/**
 * Bindings e variáveis de ambiente do Worker (apps/api).
 * Ajustado em conjunto com `wrangler.toml`.
 */
export interface Env {
  /** Ambiente de execução: development | preview | production. */
  ENVIRONMENT: string
  /** Versão da API exposta em /api/v1. */
  API_VERSION: string
  /** URL pública do front-end (usada em links e CORS). */
  APP_URL: string
  /** Banco D1 principal. */
  DB: D1Database
  /** Bucket R2 (logos e exportações). */
  BUCKET: R2Bucket

  // Segredos (via `wrangler secret put`, nunca no repositório).
  JWT_SECRET?: string
  RESEND_API_KEY?: string
  EMAIL_REMETENTE?: string
  /** Use "nao" só em testes: libera lojas sem pagamento. */
  COBRANCA_OBRIGATORIA?: string
  ASAAS_API_KEY?: string
  /** Sandbox: https://api-sandbox.asaas.com/v3 */
  ASAAS_BASE_URL?: string
  ASAAS_WEBHOOK_TOKEN?: string
}
