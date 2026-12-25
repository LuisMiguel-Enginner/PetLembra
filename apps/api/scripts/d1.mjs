#!/usr/bin/env node
// Backup e restauração do banco D1 do PetLembra.
//
// Uso:
//   node scripts/d1.mjs backup  [--local|--remote] [--env=<nome>] [--dir=<pasta>]
//   node scripts/d1.mjs restore <arquivo.sql> [--local|--remote] [--env=<nome>]
//
// O backup gera um .sql com esquema e dados (via `wrangler d1 export`); a
// restauração reaplica esse arquivo (via `wrangler d1 execute --file`). Por
// padrão opera em --remote (produção); use --local para o banco de desenvolvimento.
import { spawnSync } from 'node:child_process'
import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const BANCO = 'petlembra'

/** Executa um comando do wrangler herdando o terminal; encerra em caso de falha. */
function wrangler(args) {
  // Monta a linha como texto único para não acionar o aviso de depreciação do
  // Node ao passar um array com `shell: true` (Windows resolve o `pnpm.cmd`).
  const linha = ['pnpm', 'exec', 'wrangler', ...args].map(citar).join(' ')
  const resultado = spawnSync(linha, { stdio: 'inherit', shell: true })
  if (resultado.status !== 0) {
    console.error(`\nFalhou: wrangler ${args.join(' ')}`)
    process.exit(resultado.status ?? 1)
  }
}

/** Protege um argumento com aspas quando contém espaços. */
function citar(valor) {
  return /\s/.test(valor) ? `"${valor}"` : valor
}

function lerFlags(argumentos) {
  const local = argumentos.includes('--local')
  const env = argumentos.find((a) => a.startsWith('--env='))?.slice('--env='.length)
  const dir = argumentos.find((a) => a.startsWith('--dir='))?.slice('--dir='.length) ?? 'backup'
  const posicionais = argumentos.filter((a) => !a.startsWith('--'))
  return { local, env, dir, posicionais }
}

/** Argumentos de ambiente/alvo comuns ao export e ao execute. */
function alvo({ local, env }) {
  const args = [local ? '--local' : '--remote']
  if (env) args.push('--env', env)
  return args
}

function comandoBackup(argumentos) {
  const { local, env, dir } = lerFlags(argumentos)
  const pasta = resolve(process.cwd(), dir)
  mkdirSync(pasta, { recursive: true })

  const carimbo = new Date().toISOString().replace(/[:.]/g, '-')
  const arquivo = join(pasta, `${BANCO}-${local ? 'local' : 'remoto'}-${carimbo}.sql`)

  console.log(`Exportando o banco "${BANCO}" (${local ? 'local' : 'remoto'}) para ${arquivo}`)
  wrangler(['d1', 'export', BANCO, ...alvo({ local, env }), '--output', arquivo])
  console.log(`\nBackup concluído: ${arquivo}`)
}

/**
 * Torna o SQL do backup idempotente: o `wrangler d1 execute` já cria a tabela
 * `d1_migrations` antes de rodar o arquivo, então um dump com `CREATE TABLE`
 * puro falharia. Reescrevemos para `IF NOT EXISTS` e `INSERT OR IGNORE`, o que
 * permite restaurar sobre um banco vazio ou parcialmente criado.
 */
function tornarIdempotente(sql) {
  return sql
    .replace(/CREATE TABLE (?!IF NOT EXISTS)/g, 'CREATE TABLE IF NOT EXISTS ')
    .replace(/CREATE UNIQUE INDEX (?!IF NOT EXISTS)/g, 'CREATE UNIQUE INDEX IF NOT EXISTS ')
    .replace(/CREATE INDEX (?!IF NOT EXISTS)/g, 'CREATE INDEX IF NOT EXISTS ')
    .replace(/INSERT INTO /g, 'INSERT OR IGNORE INTO ')
}

function comandoRestaurar(argumentos) {
  const { local, env, posicionais } = lerFlags(argumentos)
  const arquivo = posicionais[0]
  if (!arquivo) {
    console.error('Informe o arquivo .sql a restaurar: node scripts/d1.mjs restore <arquivo.sql>')
    process.exit(1)
  }
  if (!existsSync(resolve(process.cwd(), arquivo))) {
    console.error(`Arquivo não encontrado: ${arquivo}`)
    process.exit(1)
  }

  // Gera uma cópia idempotente temporária (fora do repositório) para o wrangler.
  const temporario = join(tmpdir(), `petlembra-restore-${Date.now()}.sql`)
  writeFileSync(temporario, tornarIdempotente(readFileSync(arquivo, 'utf8')), 'utf8')

  console.log(`Restaurando ${arquivo} no banco "${BANCO}" (${local ? 'local' : 'remoto'})`)
  try {
    wrangler(['d1', 'execute', BANCO, ...alvo({ local, env }), '--file', temporario])
  } finally {
    rmSync(temporario, { force: true })
  }
  console.log('\nRestauração concluída.')
}

const [comando, ...resto] = process.argv.slice(2)
if (comando === 'backup') {
  comandoBackup(resto)
} else if (comando === 'restore') {
  comandoRestaurar(resto)
} else {
  console.error('Comando inválido. Use "backup" ou "restore".')
  process.exit(1)
}
