-- PetLembra — seed: senhas reais dos usuários de demonstração
--
-- O seed `dados_ficticios.sql` cria os usuários com hashes fictícios (não
-- funcionais). Aqui eles passam a ter senha real `petlembra123`, com
-- PBKDF2-HMAC-SHA-256, 100.000 iterações, salt de 16 bytes e hash de 32 bytes
-- (base64) — a mesma política de `src/lib/senha.ts`.
--
-- ATENÇÃO — SOMENTE DESENVOLVIMENTO/TESTE, NUNCA PRODUÇÃO.
-- Este arquivo vive em `seeds/`, fora de `migrations/`, justamente para que
-- `wrangler d1 migrations apply --remote` (rodado pelo deploy de produção)
-- NUNCA o aplique. A senha acima está em texto claro num repositório público,
-- então qualquer conta de produção que já tenha recebido este hash/salt deve
-- ter a senha trocada imediatamente (veja PENDENCIAS.md).

UPDATE usuarios
   SET senha_hash = '5FLyFr1TGCuMQf8NXibRE3w9ZDy3cKptKHDKWeu7L7Q=',
       senha_salt = 'I/D1A9kYkEWgwTqS4aYJGQ=='
 WHERE email = 'dono@amigofiel.com.br';

UPDATE usuarios
   SET senha_hash = 'EjAKUwTuPa41Bvgt3Ob1fq5IiVA6jvEljE0PL63Ll+0=',
       senha_salt = 'Qldg5Bb6YcvAdSnFZnpSZA=='
 WHERE email = 'dono@boiforte.com.br';

UPDATE usuarios
   SET senha_hash = 'YTtLz0pJxxKbFwaQ+BeL4h5+wNKytt5Xea7yjRGy59w=',
       senha_salt = 'NKqdnBZ0PQvkxhUIqt5PeA=='
 WHERE email = 'admin@petlembra.com.br';
