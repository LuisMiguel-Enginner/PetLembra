import { LIMITES_PLANOS, type Plano } from '@petlembra/shared'

export function beneficiosDoPlano(plano: Plano): string[] {
  const limite = LIMITES_PLANOS[plano]
  return [
    limite.usuarios === null ? 'Usuários ilimitados' : `Até ${limite.usuarios} usuários`,
    limite.animais === null ? 'Animais ilimitados' : `Até ${limite.animais} animais`,
    `Calendário com ${limite.mesesCalendario} meses à frente`,
    'Fila do dia, WhatsApp e relatórios'
  ]
}
