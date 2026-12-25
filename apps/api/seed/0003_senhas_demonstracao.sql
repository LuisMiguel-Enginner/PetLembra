-- PetLembra — 0003: senhas reais dos usuários de demonstração
--
-- A migração 0002 criou os usuários com hashes fictícios (não funcionais).
-- Aqui eles passam a ter senha real `petlembra123`, com PBKDF2-HMAC-SHA-256,
-- 100.000 iterações, salt de 16 bytes e hash de 32 bytes (base64) — a mesma
-- política de `src/lib/senha.ts`. Apenas para ambiente de desenvolvimento.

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
