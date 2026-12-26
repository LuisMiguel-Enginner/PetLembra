-- PetLembra — seed: dados fictícios de exemplo (desenvolvimento/teste)
-- UUIDs fixos em texto (8-4-4-4-12), datas AAAA-MM-DD e valores em centavos.
-- Ordem de inserção respeita as chaves estrangeiras (pais antes dos filhos).
--
-- Fica em `seeds/`, fora de `migrations/`: `wrangler d1 migrations apply --remote`
-- (produção) nunca aplica este arquivo. Use `pnpm db:seed:local` para carregá-lo
-- no D1 local.

-- Lojas ----------------------------------------------------------------------
INSERT INTO lojas
  (id, nome, cnpj, telefone, email, antecedencia_dias, cor_base, cor_acao,
   logo_url, status, criado_em, atualizado_em) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Pet Shop Amigo Fiel',
   '12345678000190', '1133334444', 'contato@amigofiel.com.br', 3,
   '#12382b', '#c8f04b', NULL, 'ativa',
   '2026-01-05T12:00:00Z', '2026-01-05T12:00:00Z'),
  ('22222222-2222-4222-8222-222222222222', 'Agropecuária Boi Forte',
   '98765432000155', '6233332222', 'contato@boiforte.com.br', 5,
   '#1b3a2f', '#e2ff6b', NULL, 'ativa',
   '2026-02-10T12:00:00Z', '2026-02-10T12:00:00Z');

-- Usuários (1 dono por loja + 1 admin da plataforma sem loja) -----------------
-- senha_hash / senha_salt fictícios (não funcionais para login).
INSERT INTO usuarios
  (id, loja_id, nome, email, senha_hash, senha_salt, perfil, ativo,
   ultimo_acesso_em, criado_em, atualizado_em) VALUES
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111',
   'Marina Alves', 'dono@amigofiel.com.br', 'ficticio_hash_dono_amigo',
   'ficticio_salt_dono_amigo', 'dono', 1, '2026-12-20T09:30:00Z',
   '2026-01-05T12:00:00Z', '2026-12-20T09:30:00Z'),
  ('a2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222',
   'Rafael Nunes', 'dono@boiforte.com.br', 'ficticio_hash_dono_boi',
   'ficticio_salt_dono_boi', 'dono', 1, '2026-12-18T14:00:00Z',
   '2026-02-10T12:00:00Z', '2026-12-18T14:00:00Z'),
  ('a3333333-3333-4333-8333-333333333333', NULL,
   'Equipe PetLembra', 'admin@petlembra.com.br', 'ficticio_hash_admin',
   'ficticio_salt_admin', 'admin_plataforma', 1, '2026-12-22T08:00:00Z',
   '2026-01-01T00:00:00Z', '2026-12-22T08:00:00Z');

-- Tutores (3 na loja 1, 1 na loja 2; um sem consentimento) --------------------
INSERT INTO tutores
  (id, loja_id, nome, telefone, email, consentimento, consentimento_em,
   observacoes, ativo, criado_em, atualizado_em) VALUES
  ('b1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111',
   'Maria Souza', '11999990001', 'maria.souza@exemplo.com', 1,
   '2026-01-06T10:00:00Z', 'Tutora assídua', 1,
   '2026-01-06T10:00:00Z', '2026-01-06T10:00:00Z'),
  ('b2222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111',
   'João Pereira', '11999990002', 'joao.pereira@exemplo.com', 1,
   '2026-01-07T11:00:00Z', NULL, 1,
   '2026-01-07T11:00:00Z', '2026-01-07T11:00:00Z'),
  ('b3333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111',
   'Ana Lima', '11999990003', NULL, 0, NULL,
   'Ainda não autorizou contato', 1,
   '2026-01-08T12:00:00Z', '2026-01-08T12:00:00Z'),
  ('b4444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222',
   'Carlos Mendes', '62999990004', 'carlos.mendes@exemplo.com', 1,
   '2026-02-11T09:00:00Z', 'Produtor rural', 1,
   '2026-02-11T09:00:00Z', '2026-02-11T09:00:00Z');

-- Animais (5) ----------------------------------------------------------------
INSERT INTO animais
  (id, loja_id, tutor_id, nome, especie, raca, porte, nascimento, observacoes,
   ativo, criado_em, atualizado_em) VALUES
  ('c1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111',
   'b1111111-1111-4111-8111-111111111111', 'Rex', 'cachorro', 'Labrador',
   'grande', '2021-03-15', NULL, 1, '2026-01-06T10:05:00Z', '2026-01-06T10:05:00Z'),
  ('c2222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111',
   'b1111111-1111-4111-8111-111111111111', 'Mia', 'gato', 'SRD',
   'pequeno', '2023-07-01', NULL, 1, '2026-01-06T10:06:00Z', '2026-01-06T10:06:00Z'),
  ('c3333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111',
   'b2222222-2222-4222-8222-222222222222', 'Thor', 'cachorro', 'Pastor Alemão',
   'grande', '2020-11-20', NULL, 1, '2026-01-07T11:05:00Z', '2026-01-07T11:05:00Z'),
  ('c4444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222',
   'b4444444-4444-4444-8444-444444444444', 'Caramelo', 'cachorro', 'SRD',
   'medio', '2019-05-10', NULL, 1, '2026-02-11T09:05:00Z', '2026-02-11T09:05:00Z'),
  ('c5555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111',
   'b3333333-3333-4333-8333-333333333333', 'Luna', 'gato', 'Siamês',
   'pequeno', '2022-09-30', NULL, 1, '2026-01-08T12:05:00Z', '2026-01-08T12:05:00Z');

-- Produtos (mistura de racao e padrao, incluindo vacina e vermífugo) ----------
INSERT INTO produtos
  (id, loja_id, nome, tipo, duracao_dias, ativo, criado_em, atualizado_em) VALUES
  ('d1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111',
   'Ração Premium Adulto 15kg', 'racao', 30, 1,
   '2026-01-05T12:10:00Z', '2026-01-05T12:10:00Z'),
  ('d2222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111',
   'Vacina V10', 'padrao', 365, 1,
   '2026-01-05T12:11:00Z', '2026-01-05T12:11:00Z'),
  ('d3333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111',
   'Vermífugo', 'padrao', 90, 1,
   '2026-01-05T12:12:00Z', '2026-01-05T12:12:00Z'),
  ('d4444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111',
   'Antipulgas', 'padrao', 30, 1,
   '2026-01-05T12:13:00Z', '2026-01-05T12:13:00Z'),
  ('d5555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111',
   'Ração Filhotes 10kg', 'racao', 21, 1,
   '2026-01-05T12:14:00Z', '2026-01-05T12:14:00Z'),
  ('d6666666-6666-4666-8666-666666666666', '22222222-2222-4222-8222-222222222222',
   'Ração Equina 20kg', 'racao', 45, 1,
   '2026-02-10T12:15:00Z', '2026-02-10T12:15:00Z');

-- Eventos de compra ----------------------------------------------------------
-- Caso A — Rex (A1) + Ração Premium (P1): 4 compras -> média dos últimos 3
--          intervalos (30, 34 e 26 dias) = 30 dias; ciclo aberto já na fila.
-- Caso B — Mia (A2) + Ração Filhotes (P5): 2 compras -> média de 1 intervalo (30);
--          ciclo aberto ainda fora da fila.
-- Caso C — Thor (A3) + Vermífugo (P3, padrao): 1ª compra já gera ciclo na fila.
-- Caso D — Caramelo (A4) + Vacina V10 (P2, padrao): 1ª compra gera ciclo na fila.
INSERT INTO eventos
  (id, loja_id, animal_id, produto_id, tipo, data, quantidade, valor_centavos,
   observacoes, idempotency_key, evento_origem_id, natureza, criado_por, criado_em)
VALUES
  -- Caso A (Rex / Ração Premium)
  ('e0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'compra', '2026-08-25', 1, 15000, NULL, 'seed-rex-racao-1', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-08-25T13:00:00Z'),
  ('e0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'compra', '2026-09-24', 1, 15000, NULL, 'seed-rex-racao-2', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-09-24T13:10:00Z'),
  ('e0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'compra', '2026-10-28', 1, 15000, NULL, 'seed-rex-racao-3', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-10-28T15:00:00Z'),
  ('e0000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'compra', '2026-11-23', 1, 15000, NULL, 'seed-rex-racao-4', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-11-23T10:30:00Z'),
  -- Caso B (Mia / Ração Filhotes)
  ('e0000005-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111',
   'c2222222-2222-4222-8222-222222222222', 'd5555555-5555-4555-8555-555555555555',
   'compra', '2026-11-10', 1, 12000, NULL, 'seed-mia-racao-1', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-11-10T14:00:00Z'),
  ('e0000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111',
   'c2222222-2222-4222-8222-222222222222', 'd5555555-5555-4555-8555-555555555555',
   'compra', '2026-12-10', 1, 12000, NULL, 'seed-mia-racao-2', NULL, 'normal',
   'a1111111-1111-4111-8111-111111111111', '2026-12-10T14:05:00Z'),
  -- Caso C (Thor / Vermífugo)
  ('e0000007-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111',
   'c3333333-3333-4333-8333-333333333333', 'd3333333-3333-4333-8333-333333333333',
   'aplicacao', '2026-09-25', 1, 4500, 'Aplicado na loja', 'seed-thor-vermifugo-1',
   NULL, 'normal', 'a1111111-1111-4111-8111-111111111111', '2026-09-25T16:00:00Z'),
  -- Caso D (Caramelo / Vacina V10)
  ('e0000008-0000-4000-8000-000000000008', '22222222-2222-4222-8222-222222222222',
   'c4444444-4444-4444-8444-444444444444', 'd2222222-2222-4222-8222-222222222222',
   'aplicacao', '2025-12-20', 1, 8000, NULL, 'seed-caramelo-vacina-1', NULL,
   'normal', 'a2222222-2222-4222-8222-222222222222', '2025-12-20T11:00:00Z');

-- Ciclos ---------------------------------------------------------------------
-- Caso A: compras 2 e 3 já encerradas (nova compra encerra a anterior); compra 4
--         aberta e com data_contato <= hoje -> está na fila.
-- Caso B: compra 2 aberta, data_contato futura (2027-01-06) -> fora da fila.
-- Caso C: compra 1 (padrao) aberta, data_contato 2026-12-21 -> na fila.
-- Caso D: compra 1 (padrao) aberta, data_contato 2026-12-17 -> na fila.
INSERT INTO ciclos
  (id, loja_id, animal_id, produto_id, evento_origem_id, data_compra,
   duracao_dias, vencimento, data_contato, status, encerrado_em, criado_em) VALUES
  ('f0000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'e0000002-0000-4000-8000-000000000002', '2026-09-24', 30, '2026-10-24',
   '2026-10-21', 'encerrado', '2026-10-28T15:00:00Z', '2026-09-24T13:10:00Z'),
  ('f0000003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'e0000003-0000-4000-8000-000000000003', '2026-10-28', 32, '2026-11-29',
   '2026-11-26', 'encerrado', '2026-11-23T10:30:00Z', '2026-10-28T15:00:00Z'),
  ('f0000004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111',
   'c1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111',
   'e0000004-0000-4000-8000-000000000004', '2026-11-23', 30, '2026-12-23',
   '2026-12-20', 'aberto', NULL, '2026-11-23T10:30:00Z'),
  ('f0000006-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111',
   'c2222222-2222-4222-8222-222222222222', 'd5555555-5555-4555-8555-555555555555',
   'e0000006-0000-4000-8000-000000000006', '2026-12-10', 30, '2027-01-09',
   '2027-01-06', 'aberto', NULL, '2026-12-10T14:05:00Z'),
  ('f0000007-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111',
   'c3333333-3333-4333-8333-333333333333', 'd3333333-3333-4333-8333-333333333333',
   'e0000007-0000-4000-8000-000000000007', '2026-09-25', 90, '2026-12-24',
   '2026-12-21', 'aberto', NULL, '2026-09-25T16:00:00Z'),
  ('f0000008-0000-4000-8000-000000000008', '22222222-2222-4222-8222-222222222222',
   'c4444444-4444-4444-8444-444444444444', 'd2222222-2222-4222-8222-222222222222',
   'e0000008-0000-4000-8000-000000000008', '2025-12-20', 365, '2026-12-20',
   '2026-12-17', 'aberto', NULL, '2025-12-20T11:00:00Z');

-- Contatos (1 sem_resposta e 1 adiado) ---------------------------------------
INSERT INTO contatos
  (id, loja_id, ciclo_id, tutor_id, animal_id, produto_id, data_contato, mensagem,
   resultado, adiado_para, tentativa, voltou_a_comprar, criado_por, criado_em) VALUES
  ('a0000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'f0000007-0000-4000-8000-000000000007', 'b2222222-2222-4222-8222-222222222222',
   'c3333333-3333-4333-8333-333333333333', 'd3333333-3333-4333-8333-333333333333',
   '2026-12-21', 'Olá João! Está na hora de vermifugar o Thor. Podemos agendar?',
   'sem_resposta', NULL, 1, 0, 'a1111111-1111-4111-8111-111111111111',
   '2026-12-21T13:00:00Z'),
  ('a0000002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
   'f0000008-0000-4000-8000-000000000008', 'b4444444-4444-4444-8444-444444444444',
   'c4444444-4444-4444-8444-444444444444', 'd2222222-2222-4222-8222-222222222222',
   '2026-12-17', 'Olá Carlos! A vacina do Caramelo está próxima do vencimento.',
   'adiado', '2026-12-20', 1, 0, 'a2222222-2222-4222-8222-222222222222',
   '2026-12-17T13:30:00Z');

-- Modelos de mensagem (2 na loja 1, 1 na loja 2) -----------------------------
INSERT INTO modelos_mensagem
  (id, loja_id, nome, canal, corpo, padrao, criado_em, atualizado_em) VALUES
  ('9a000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Lembrete de recompra de ração', 'whatsapp',
   'Olá {{tutor}}! A ração do {{animal}} deve estar acabando. Quer que separemos?',
   1, '2026-01-06T09:00:00Z', '2026-01-06T09:00:00Z'),
  ('9a000002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   'Aviso de vacina', 'whatsapp',
   'Olá {{tutor}}! A vacina do {{animal}} está vencendo. Agende a aplicação.',
   0, '2026-01-06T09:05:00Z', '2026-01-06T09:05:00Z'),
  ('9a000003-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222',
   'Lembrete de ração equina', 'whatsapp',
   'Olá {{tutor}}! Hora de repor a ração do {{animal}}. Podemos ajudar?',
   1, '2026-02-11T08:00:00Z', '2026-02-11T08:00:00Z');

-- Assinatura (1 em teste) ----------------------------------------------------
INSERT INTO assinaturas
  (id, loja_id, provedor, cliente_id_externo, assinatura_id_externo, plano,
   valor_centavos, status, trial_ate, proximo_vencimento, criado_em, atualizado_em)
VALUES
  ('7a000001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'asaas', 'cli_ficticio_amigo_fiel', 'sub_ficticia_amigo_fiel', 'essencial',
   9900, 'teste', '2027-01-15', '2027-01-15', '2026-12-15T12:00:00Z',
   '2026-12-15T12:00:00Z');
