import { LIMITES_PLANOS, PLANOS, type Plano } from '@petlembra/shared'
import { AppError } from './errors'

export async function limitesDaLoja(db: D1Database, lojaId: string) {
  const linha = await db
    .prepare('SELECT plano, status FROM assinaturas WHERE loja_id = ? ORDER BY criado_em DESC LIMIT 1')
    .bind(lojaId)
    .first<{ plano: Plano; status: string }>()
  if (!linha) return LIMITES_PLANOS[PLANOS.PRO]
  // Plano não pago não libera os limites maiores.
  const emDia = linha.status === 'ativa' || linha.status === 'teste'
  return LIMITES_PLANOS[emDia ? linha.plano : PLANOS.ESSENCIAL]
}

export function limiteDoPlano(oQue: string): AppError {
  return new AppError('LIMITE_DO_PLANO', `${oQue} Mude para o plano Pro em Assinatura.`, 403)
}
