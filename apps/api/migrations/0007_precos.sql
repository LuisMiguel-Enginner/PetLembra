-- Novos preços: Essencial R$ 100 e Pro R$ 165.
UPDATE assinaturas SET valor_centavos = 10000 WHERE plano = 'essencial';
UPDATE assinaturas SET valor_centavos = 16500 WHERE plano = 'pro';
