/**
 * Senhas e tokens opacos (PBKDF2-HMAC-SHA-256 via WebCrypto).
 *
 * O runtime do Cloudflare Workers limita o PBKDF2 a 100.000 iterações por chamada
 * (proteção contra DoS). O valor adotado está registrado em PENDENCIAS.md.
 */

export const ITERACOES_PBKDF2 = 100_000
const TAMANHO_SALT = 16
const TAMANHO_HASH = 32
const TAMANHO_TOKEN = 32

const codificador = new TextEncoder()

function paraBase64(bytes: Uint8Array): string {
  let binario = ''
  for (let i = 0; i < bytes.length; i++) {
    binario += String.fromCharCode(bytes[i] ?? 0)
  }
  return btoa(binario)
}

function deBase64(texto: string): Uint8Array {
  const binario = atob(texto)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i)
  }
  return bytes
}

function paraBase64Url(bytes: Uint8Array): string {
  return paraBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Gera um salt aleatório de 16 bytes, em base64. */
export function gerarSalt(): string {
  return paraBase64(crypto.getRandomValues(new Uint8Array(TAMANHO_SALT)))
}

async function derivar(senha: string, salt: Uint8Array, iteracoes: number): Promise<Uint8Array> {
  const chave = await crypto.subtle.importKey('raw', codificador.encode(senha), 'PBKDF2', false, [
    'deriveBits'
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: iteracoes, hash: 'SHA-256' },
    chave,
    TAMANHO_HASH * 8
  )
  return new Uint8Array(bits)
}

/** Cria o par (hash, salt) de uma senha. Ambos em base64. */
export async function gerarHashSenha(senha: string): Promise<{ hash: string; salt: string }> {
  const salt = gerarSalt()
  const hash = await derivar(senha, deBase64(salt), ITERACOES_PBKDF2)
  return { hash: paraBase64(hash), salt }
}

/** Comparação em tempo constante para evitar ataques por temporização. */
function iguaisTempoConstante(a: Uint8Array, b: Uint8Array): boolean {
  const tamanho = Math.max(a.length, b.length)
  let diferenca = a.length ^ b.length
  for (let i = 0; i < tamanho; i++) {
    diferenca |= (a[i] ?? 0) ^ (b[i] ?? 0)
  }
  return diferenca === 0
}

/**
 * Compara dois segredos em texto (ex.: token de webhook) em tempo constante.
 * Útil fora do fluxo de senha, onde normalmente se compararia com `===`.
 */
export function segredosIguais(a: string, b: string): boolean {
  return iguaisTempoConstante(codificador.encode(a), codificador.encode(b))
}

/** Verifica se a senha confere com o hash e o salt guardados. */
export async function verificarSenha(senha: string, hash: string, salt: string): Promise<boolean> {
  const esperado = deBase64(hash)
  const calculado = await derivar(senha, deBase64(salt), ITERACOES_PBKDF2)
  return iguaisTempoConstante(esperado, calculado)
}

/** Token opaco de uso único (convite / recuperação de senha), em base64url. */
export function gerarToken(): string {
  return paraBase64Url(crypto.getRandomValues(new Uint8Array(TAMANHO_TOKEN)))
}

/** SHA-256 do token, em base64 — é apenas isso que fica gravado no banco. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', codificador.encode(token))
  return paraBase64(new Uint8Array(digest))
}
