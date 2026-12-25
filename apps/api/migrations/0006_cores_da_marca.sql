-- Lojas com as cores antigas passam para a nova identidade.
UPDATE lojas SET cor_base = '#14322b' WHERE cor_base = '#12382b';
UPDATE lojas SET cor_acao = '#cfa760' WHERE cor_acao = '#c8f04b';
