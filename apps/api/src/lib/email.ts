import type { Env } from '../env'

/** Envia pela Resend. Sem chave configurada não faz nada; falha não derruba a requisição. */
export async function enviarEmail(env: Env, para: string, assunto: string, texto: string): Promise<void> {
  if (!env.RESEND_API_KEY || !env.EMAIL_REMETENTE) return
  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_REMETENTE, to: [para], subject: assunto, text: texto })
    })
    if (!resposta.ok) console.error(JSON.stringify({ evento: 'email_falhou', status: resposta.status }))
  } catch {
    console.error(JSON.stringify({ evento: 'email_falhou' }))
  }
}
