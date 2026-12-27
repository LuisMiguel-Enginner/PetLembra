import { AppError } from './errors'

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const encoder = new TextEncoder()

function codificarBase32(bytes: Uint8Array): string {
  let acumulado = 0
  let bits = 0
  let resultado = ''
  for (const byte of bytes) {
    acumulado = (acumulado << 8) | byte
    bits += 8
    while (bits >= 5) {
      resultado += BASE32[(acumulado >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) resultado += BASE32[(acumulado << (5 - bits)) & 31]
  return resultado
}

function decodificarBase32(texto: string): Uint8Array {
  let acumulado = 0
  let bits = 0
  const bytes: number[] = []
  for (const caractere of texto.toUpperCase().replace(/=+$/, '')) {
    const valor = BASE32.indexOf(caractere)
    if (valor < 0) throw new AppError('MFA_CONFIG_INVALIDA', 'Configuração de MFA inválida.', 500)
    acumulado = (acumulado << 5) | valor
    bits += 5
    if (bits >= 8) {
      bytes.push((acumulado >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(bytes)
}

function paraBase64Url(bytes: Uint8Array): string {
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function deBase64Url(texto: string): Uint8Array {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/')
  const binario = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  return Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0))
}

async function chaveDeCriptografia(segredo: string): Promise<CryptoKey> {
  const derivada = await crypto.subtle.digest('SHA-256', encoder.encode(`petlembra-totp:${segredo}`))
  return crypto.subtle.importKey('raw', derivada, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export function gerarSegredoTotp(): string {
  return codificarBase32(crypto.getRandomValues(new Uint8Array(20)))
}

export async function protegerSegredoTotp(segredo: string, jwtSecret: string): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const chave = await chaveDeCriptografia(jwtSecret)
  const cifra = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce },
    chave,
    decodificarBase32(segredo)
  )
  const combinado = new Uint8Array(nonce.length + cifra.byteLength)
  combinado.set(nonce)
  combinado.set(new Uint8Array(cifra), nonce.length)
  return paraBase64Url(combinado)
}

export async function revelarSegredoTotp(cifrado: string, jwtSecret: string): Promise<string> {
  try {
    const combinado = deBase64Url(cifrado)
    const nonce = combinado.slice(0, 12)
    const cifra = combinado.slice(12)
    const chave = await chaveDeCriptografia(jwtSecret)
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, chave, cifra)
    return codificarBase32(new Uint8Array(claro))
  } catch {
    throw new AppError('MFA_CONFIG_INVALIDA', 'Não foi possível ler a configuração de MFA.', 500)
  }
}

export async function gerarCodigoTotp(segredo: string, instante = Date.now()): Promise<string> {
  const contador = Math.floor(instante / 30_000)
  const mensagem = new Uint8Array(8)
  let restante = contador
  for (let i = 7; i >= 0; i--) {
    mensagem[i] = restante & 255
    restante = Math.floor(restante / 256)
  }
  const chave = await crypto.subtle.importKey(
    'raw',
    decodificarBase32(segredo),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  )
  const assinatura = new Uint8Array(await crypto.subtle.sign('HMAC', chave, mensagem))
  const deslocamento = assinatura[assinatura.length - 1]! & 15
  const numero =
    (((assinatura[deslocamento]! & 127) << 24) |
      ((assinatura[deslocamento + 1]! & 255) << 16) |
      ((assinatura[deslocamento + 2]! & 255) << 8) |
      (assinatura[deslocamento + 3]! & 255)) %
    1_000_000
  return String(numero).padStart(6, '0')
}

export async function verificarCodigoTotp(segredo: string, codigo: string): Promise<boolean> {
  if (!/^\d{6}$/.test(codigo)) return false
  const agora = Date.now()
  const candidatos = await Promise.all(
    [-30_000, 0, 30_000].map((ajuste) => gerarCodigoTotp(segredo, agora + ajuste))
  )
  return candidatos.some((candidato) => candidato === codigo)
}

export function uriTotp(email: string, segredo: string): string {
  const rotulo = encodeURIComponent(`PetLembra:${email}`)
  return `otpauth://totp/${rotulo}?secret=${segredo}&issuer=PetLembra&algorithm=SHA1&digits=6&period=30`
}
