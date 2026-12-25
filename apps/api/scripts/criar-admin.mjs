// Gera o SQL que cria o administrador da plataforma, com a senha que você escolher.
// Uso: node scripts/criar-admin.mjs voce@exemplo.com "uma senha longa" > admin.sql
//      npx wrangler d1 execute petlembra --remote --file=admin.sql   (e apague admin.sql)
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto'

const [email, senha] = process.argv.slice(2)
if (!email?.includes('@') || email.includes("'") || !senha || senha.length < 12) {
  console.error('Informe um e-mail e uma senha com pelo menos 12 caracteres.')
  process.exit(1)
}

const salt = randomBytes(16)
const hash = pbkdf2Sync(senha, salt, 100_000, 32, 'sha256')
const agora = new Date().toISOString()

console.log(`INSERT INTO usuarios (id, loja_id, nome, email, senha_hash, senha_salt, perfil, ativo, criado_em, atualizado_em)
VALUES ('${randomUUID()}', NULL, 'Administrador', '${email.toLowerCase()}', '${hash.toString('base64')}', '${salt.toString('base64')}', 'admin_plataforma', 1, '${agora}', '${agora}');`)
