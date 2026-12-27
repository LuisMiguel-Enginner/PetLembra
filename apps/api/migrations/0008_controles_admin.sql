ALTER TABLE usuarios ADD COLUMN totp_secret TEXT;
ALTER TABLE usuarios ADD COLUMN totp_secret_pendente TEXT;
ALTER TABLE usuarios ADD COLUMN totp_ativo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lojas ADD COLUMN cancelada_em TEXT;
ALTER TABLE lojas ADD COLUMN bloqueio_origem TEXT;
ALTER TABLE lojas ADD COLUMN expurgo_em TEXT;
ALTER TABLE lojas ADD COLUMN observacao_admin TEXT;

CREATE TABLE sessoes (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id),
  criado_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  revogado_em TEXT,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX idx_sessoes_usuario_id ON sessoes (usuario_id);
CREATE INDEX idx_sessoes_expira_em ON sessoes (expira_em);

CREATE TABLE erros_api (
  id TEXT PRIMARY KEY,
  status INTEGER NOT NULL,
  rota TEXT NOT NULL,
  criado_em TEXT NOT NULL
);
CREATE INDEX idx_erros_api_criado_em ON erros_api (criado_em);

CREATE TABLE exclusoes_agendadas (
  loja_id TEXT PRIMARY KEY REFERENCES lojas (id),
  expurgo_em TEXT NOT NULL,
  solicitado_por TEXT NOT NULL,
  criado_em TEXT NOT NULL
);

CREATE TABLE backups_execucoes (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  status TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  detalhes TEXT
);
