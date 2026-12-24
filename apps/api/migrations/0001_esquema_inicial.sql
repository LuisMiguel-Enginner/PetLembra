-- PetLembra — 0001: esquema inicial (Cloudflare D1 / SQLite)
-- Convenções:
--   * ids: UUID em TEXT (formato 8-4-4-4-12);
--   * datas de negócio: TEXT no formato AAAA-MM-DD (fuso America/Sao_Paulo);
--   * dinheiro: centavos (INTEGER);
--   * colunas de tempo (criado_em / atualizado_em): TEXT NOT NULL ISO 8601 UTC.
-- Toda tabela de negócio carrega loja_id, sempre conferido no servidor contra a sessão.

-- 1. Lojas -------------------------------------------------------------------
CREATE TABLE lojas (
  id                TEXT PRIMARY KEY,
  nome              TEXT NOT NULL,
  cnpj              TEXT,
  telefone          TEXT,
  email             TEXT,
  antecedencia_dias INTEGER NOT NULL DEFAULT 3,
  cor_base          TEXT NOT NULL DEFAULT '#12382b',
  cor_acao          TEXT NOT NULL DEFAULT '#c8f04b',
  logo_url          TEXT,
  status            TEXT NOT NULL DEFAULT 'ativa'
                      CHECK (status IN ('ativa', 'bloqueada', 'cancelada')),
  criado_em         TEXT NOT NULL,
  atualizado_em     TEXT NOT NULL
);

-- 2. Usuários ----------------------------------------------------------------
CREATE TABLE usuarios (
  id              TEXT PRIMARY KEY,
  loja_id         TEXT REFERENCES lojas (id),
  nome            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  senha_hash      TEXT NOT NULL,
  senha_salt      TEXT NOT NULL,
  perfil          TEXT NOT NULL
                    CHECK (perfil IN ('dono', 'atendente', 'admin_plataforma')),
  ativo           INTEGER NOT NULL DEFAULT 1,
  ultimo_acesso_em TEXT,
  criado_em       TEXT NOT NULL,
  atualizado_em   TEXT NOT NULL
);

CREATE INDEX idx_usuarios_loja_id ON usuarios (loja_id);

-- 3. Convites ----------------------------------------------------------------
CREATE TABLE convites (
  id         TEXT PRIMARY KEY,
  loja_id    TEXT NOT NULL REFERENCES lojas (id),
  email      TEXT NOT NULL,
  perfil     TEXT NOT NULL CHECK (perfil IN ('dono', 'atendente')),
  token_hash TEXT NOT NULL,
  expira_em  TEXT NOT NULL,
  usado_em   TEXT,
  criado_por TEXT,
  criado_em  TEXT NOT NULL
);

CREATE INDEX idx_convites_loja_id ON convites (loja_id);
CREATE INDEX idx_convites_token_hash ON convites (token_hash);

-- 4. Tokens (recuperação de senha / convite) ---------------------------------
CREATE TABLE tokens (
  id         TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios (id),
  tipo       TEXT NOT NULL CHECK (tipo IN ('recuperacao_senha', 'convite')),
  token_hash TEXT NOT NULL,
  expira_em  TEXT NOT NULL,
  usado_em   TEXT,
  criado_em  TEXT NOT NULL
);

CREATE INDEX idx_tokens_usuario_id ON tokens (usuario_id);
CREATE INDEX idx_tokens_token_hash ON tokens (token_hash);

-- 5. Tutores -----------------------------------------------------------------
CREATE TABLE tutores (
  id               TEXT PRIMARY KEY,
  loja_id          TEXT NOT NULL REFERENCES lojas (id),
  nome             TEXT NOT NULL,
  telefone         TEXT NOT NULL,
  email            TEXT,
  consentimento    INTEGER NOT NULL DEFAULT 0,
  consentimento_em TEXT,
  observacoes      TEXT,
  ativo            INTEGER NOT NULL DEFAULT 1,
  criado_em        TEXT NOT NULL,
  atualizado_em    TEXT NOT NULL
);

CREATE INDEX idx_tutores_loja_id ON tutores (loja_id);
CREATE INDEX idx_tutores_loja_telefone ON tutores (loja_id, telefone);

-- 6. Animais -----------------------------------------------------------------
CREATE TABLE animais (
  id            TEXT PRIMARY KEY,
  loja_id       TEXT NOT NULL REFERENCES lojas (id),
  tutor_id      TEXT NOT NULL REFERENCES tutores (id),
  nome          TEXT NOT NULL,
  especie       TEXT,
  raca          TEXT,
  porte         TEXT,
  nascimento    TEXT,
  observacoes   TEXT,
  ativo         INTEGER NOT NULL DEFAULT 1,
  criado_em     TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE INDEX idx_animais_loja_id ON animais (loja_id);
CREATE INDEX idx_animais_tutor_id ON animais (tutor_id);

-- 7. Produtos ----------------------------------------------------------------
CREATE TABLE produtos (
  id            TEXT PRIMARY KEY,
  loja_id       TEXT NOT NULL REFERENCES lojas (id),
  nome          TEXT NOT NULL,
  tipo          TEXT NOT NULL CHECK (tipo IN ('racao', 'padrao')),
  duracao_dias  INTEGER NOT NULL CHECK (duracao_dias BETWEEN 1 AND 3650),
  ativo         INTEGER NOT NULL DEFAULT 1,
  criado_em     TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE INDEX idx_produtos_loja_id ON produtos (loja_id);

-- 8. Eventos (compras / aplicações) ------------------------------------------
-- NUNCA apagados. Correção e estorno são novos registros apontando para o
-- evento de origem via evento_origem_id, com a respectiva natureza.
CREATE TABLE eventos (
  id                TEXT PRIMARY KEY,
  loja_id           TEXT NOT NULL REFERENCES lojas (id),
  animal_id         TEXT NOT NULL REFERENCES animais (id),
  produto_id        TEXT NOT NULL REFERENCES produtos (id),
  tipo              TEXT NOT NULL CHECK (tipo IN ('compra', 'aplicacao')),
  data              TEXT NOT NULL,
  quantidade        INTEGER,
  valor_centavos    INTEGER,
  observacoes       TEXT,
  idempotency_key   TEXT,
  evento_origem_id  TEXT REFERENCES eventos (id),
  natureza          TEXT NOT NULL DEFAULT 'normal'
                      CHECK (natureza IN ('normal', 'correcao', 'estorno')),
  criado_por        TEXT,
  criado_em         TEXT NOT NULL,
  UNIQUE (loja_id, idempotency_key)
);

CREATE INDEX idx_eventos_loja_id ON eventos (loja_id);
CREATE INDEX idx_eventos_loja_animal_produto
  ON eventos (loja_id, animal_id, produto_id);
CREATE INDEX idx_eventos_loja_data ON eventos (loja_id, data);

-- 9. Ciclos ------------------------------------------------------------------
-- Um ciclo por compra relevante; nova compra do mesmo animal+produto encerra o
-- ciclo anterior e abre um novo. Vencimento = data_compra + duracao_dias;
-- data_contato = vencimento - antecedencia da loja.
CREATE TABLE ciclos (
  id              TEXT PRIMARY KEY,
  loja_id         TEXT NOT NULL REFERENCES lojas (id),
  animal_id       TEXT NOT NULL REFERENCES animais (id),
  produto_id      TEXT NOT NULL REFERENCES produtos (id),
  evento_origem_id TEXT NOT NULL REFERENCES eventos (id),
  data_compra     TEXT NOT NULL,
  duracao_dias    INTEGER NOT NULL,
  vencimento      TEXT NOT NULL,
  data_contato    TEXT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('aberto', 'encerrado')),
  encerrado_em    TEXT,
  criado_em       TEXT NOT NULL
);

CREATE INDEX idx_ciclos_loja_id ON ciclos (loja_id);
CREATE INDEX idx_ciclos_loja_status_data_contato
  ON ciclos (loja_id, status, data_contato);
CREATE INDEX idx_ciclos_animal_produto ON ciclos (animal_id, produto_id);

-- 10. Contatos ---------------------------------------------------------------
-- Resultado do contato. Adiado registra adiado_para (+1, +3 ou +7 dias).
-- Sai da fila após 3 tentativas sem resposta.
CREATE TABLE contatos (
  id               TEXT PRIMARY KEY,
  loja_id          TEXT NOT NULL REFERENCES lojas (id),
  ciclo_id         TEXT NOT NULL REFERENCES ciclos (id),
  tutor_id         TEXT NOT NULL REFERENCES tutores (id),
  animal_id        TEXT NOT NULL REFERENCES animais (id),
  produto_id       TEXT NOT NULL REFERENCES produtos (id),
  data_contato     TEXT NOT NULL,
  mensagem         TEXT,
  resultado        TEXT
                     CHECK (resultado IN
                       ('respondeu', 'comprou', 'sem_resposta', 'adiado', 'parar')),
  adiado_para      TEXT,
  tentativa        INTEGER NOT NULL DEFAULT 1,
  voltou_a_comprar INTEGER NOT NULL DEFAULT 0,
  criado_por       TEXT,
  criado_em        TEXT NOT NULL
);

CREATE INDEX idx_contatos_loja_id ON contatos (loja_id);
CREATE INDEX idx_contatos_ciclo_id ON contatos (ciclo_id);
CREATE INDEX idx_contatos_loja_resultado ON contatos (loja_id, resultado);

-- 11. Assinaturas ------------------------------------------------------------
CREATE TABLE assinaturas (
  id                   TEXT PRIMARY KEY,
  loja_id              TEXT NOT NULL REFERENCES lojas (id),
  provedor             TEXT NOT NULL DEFAULT 'asaas',
  cliente_id_externo   TEXT,
  assinatura_id_externo TEXT,
  plano                TEXT NOT NULL,
  valor_centavos       INTEGER NOT NULL,
  status               TEXT NOT NULL
                         CHECK (status IN
                           ('teste', 'ativa', 'inadimplente', 'cancelada')),
  trial_ate            TEXT,
  proximo_vencimento   TEXT,
  criado_em            TEXT NOT NULL,
  atualizado_em        TEXT NOT NULL
);

CREATE INDEX idx_assinaturas_loja_id ON assinaturas (loja_id);

-- 12. Auditoria --------------------------------------------------------------
CREATE TABLE auditoria (
  id          TEXT PRIMARY KEY,
  loja_id     TEXT REFERENCES lojas (id),
  usuario_id  TEXT,
  acao        TEXT NOT NULL,
  entidade    TEXT NOT NULL,
  entidade_id TEXT,
  detalhes    TEXT,
  criado_em   TEXT NOT NULL
);

CREATE INDEX idx_auditoria_loja_id ON auditoria (loja_id);
CREATE INDEX idx_auditoria_entidade ON auditoria (entidade, entidade_id);

-- 13. Modelos de mensagem ----------------------------------------------------
CREATE TABLE modelos_mensagem (
  id            TEXT PRIMARY KEY,
  loja_id       TEXT NOT NULL REFERENCES lojas (id),
  nome          TEXT NOT NULL,
  canal         TEXT NOT NULL DEFAULT 'whatsapp',
  corpo         TEXT NOT NULL,
  padrao        INTEGER NOT NULL DEFAULT 0,
  criado_em     TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE INDEX idx_modelos_mensagem_loja_id ON modelos_mensagem (loja_id);

-- 14. Idempotência -----------------------------------------------------------
CREATE TABLE idempotencia (
  id               TEXT PRIMARY KEY,
  loja_id          TEXT REFERENCES lojas (id),
  chave            TEXT NOT NULL,
  rota             TEXT NOT NULL,
  requisicao_hash  TEXT,
  resposta_status  INTEGER,
  resposta_corpo   TEXT,
  criado_em        TEXT NOT NULL,
  UNIQUE (loja_id, chave)
);

CREATE INDEX idx_idempotencia_loja_chave ON idempotencia (loja_id, chave);
