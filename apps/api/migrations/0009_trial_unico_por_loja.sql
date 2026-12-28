CREATE UNIQUE INDEX IF NOT EXISTS idx_assinaturas_trial_unico_por_loja
  ON assinaturas(loja_id)
  WHERE trial_ate IS NOT NULL;
