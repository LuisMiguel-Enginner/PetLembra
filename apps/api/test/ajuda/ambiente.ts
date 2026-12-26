import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Miniflare } from 'miniflare'
import type { Hono } from 'hono'
import type { Env } from '../../src/env'
import type { AppEnv } from '../../src/tipos'

const DIR_MIGRACOES = fileURLToPath(new URL('../../migrations/', import.meta.url))
const DIR_SEEDS = fileURLToPath(new URL('../../seeds/', import.meta.url))

/**
 * Divide o SQL de uma migração em comandos individuais. O `exec()` do D1 é
 * limitado a uma instrução por linha e não aceita comentários, então removemos
 * as linhas de comentário e separamos por `;`. As migrações não têm `;` dentro
 * de literais de texto, o que torna a divisão segura.
 */
function dividirSql(sql: string): string[] {
  const semComentarios = sql
    .split('\n')
    .filter((linha) => !linha.trim().startsWith('--'))
    .join('\n')
  return semComentarios
    .split(';')
    .map((parte) => parte.replace(/\s+/g, ' ').trim())
    .filter((parte) => parte.length > 0)
}

/** Ambiente de teste com D1 e R2 em memória, migrações e seeds por padrão. */
export interface Ambiente {
  mf: Miniflare
  env: Env
  db: Env['DB']
  bucket: Env['BUCKET']
  encerrar: () => Promise<void>
}

const SEGREDO_TESTE = 'segredo-de-teste-onda-2'

/**
 * Sobe um Miniflare com D1 e R2 locais e aplica, em ordem, todas as migrações
 * de `apps/api/migrations` e, em seguida, os seeds de `apps/api/seeds` (dados
 * fictícios e senhas de demonstração). O `env` devolvido é injetado em
 * `app.request`. Só os testes e o `wrangler dev` local carregam `seeds/`: o
 * deploy de produção aplica apenas `migrations/` (ver `db:migrate:remote`).
 */
export async function criarAmbiente(opcoes: { incluirSeeds?: boolean } = {}): Promise<Ambiente> {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2025-01-01',
    d1Databases: { DB: 'petlembra-teste' },
    r2Buckets: ['BUCKET']
  })

  const db = (await mf.getD1Database('DB')) as unknown as Env['DB']
  const bucket = (await mf.getR2Bucket('BUCKET')) as unknown as Env['BUCKET']

  const aplicarPasta = async (diretorio: string, prefixoRelativo: string): Promise<void> => {
    const arquivos = (await readdir(diretorio)).filter((nome) => nome.endsWith('.sql')).sort()
    for (const nome of arquivos) {
      const sql = await readFile(new URL(`${prefixoRelativo}${nome}`, import.meta.url), 'utf8')
      for (const comando of dividirSql(sql)) {
        await db.prepare(comando).run()
      }
    }
  }

  await aplicarPasta(DIR_MIGRACOES, '../../migrations/')
  if (opcoes.incluirSeeds !== false) {
    await aplicarPasta(DIR_SEEDS, '../../seeds/')
  }

  const env = {
    ENVIRONMENT: 'test',
    API_VERSION: 'v1',
    APP_URL: 'http://localhost:3000',
    JWT_SECRET: SEGREDO_TESTE,
    ASAAS_API_KEY: 'chave-de-teste',
    ASAAS_WEBHOOK_TOKEN: 'token-de-teste',
    DB: db,
    BUCKET: bucket
  } as unknown as Env

  return { mf, env, db, bucket, encerrar: () => mf.dispose() }
}

/** Faz login via API com as credenciais de demonstração e devolve o cookie de sessão. */
export async function entrarComo(
  app: Hono<AppEnv>,
  env: Env,
  email: string,
  senha = 'petlembra123'
): Promise<string> {
  const res = await app.request(
    '/api/v1/auth/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, senha })
    },
    env
  )
  if (res.status !== 200) {
    throw new Error(`Falha ao autenticar ${email}: status ${res.status}`)
  }
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error(`Login de ${email} não devolveu cookie de sessão.`)
  return cookie.split(';')[0] ?? ''
}

/** Email do dono de cada loja do seed (seeds/dados_ficticios.sql). */
export const DONO_AMIGO_FIEL = 'dono@amigofiel.com.br'
export const DONO_BOI_FORTE = 'dono@boiforte.com.br'
/** Email do administrador da plataforma (sem loja) do seed. */
export const ADMIN_PLATAFORMA = 'admin@petlembra.com.br'
export const LOJA_AMIGO_FIEL = '11111111-1111-4111-8111-111111111111'
export const LOJA_BOI_FORTE = '22222222-2222-4222-8222-222222222222'
