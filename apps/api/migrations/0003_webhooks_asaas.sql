-- PetLembra — 0003: eventos de webhook do Asaas (Onda 4 / B13)
-- O Asaas entrega os webhooks no modo "ao menos uma vez", então o mesmo evento
-- pode chegar mais de uma vez. Guardamos cada `evento_id` para tornar o
-- processamento idempotente (nada de efeito duplicado).
-- A tabela não exige loja_id: a correlação com a loja é feita pelo
-- `assinatura_id_externo` no momento do processamento.
CREATE TABLE webhooks_asaas (
  id                    TEXT PRIMARY KEY,
  evento_id             TEXT NOT NULL UNIQUE,
  tipo                  TEXT NOT NULL,
  assinatura_id_externo TEXT,
  processado            INTEGER NOT NULL DEFAULT 0,
  criado_em             TEXT NOT NULL
);
