// Constantes e enums compartilhados entre apps/api e apps/web.

/** Converte os valores de um objeto constante em tupla aceita por `z.enum`. */
export function valores<T extends Record<string, string>>(
  objeto: T
): [T[keyof T], ...T[keyof T][]] {
  return Object.values(objeto) as [T[keyof T], ...T[keyof T][]]
}

export const PERFIS = {
  DONO: 'dono',
  ATENDENTE: 'atendente',
  ADMIN_PLATAFORMA: 'admin_plataforma'
} as const
export type Perfil = (typeof PERFIS)[keyof typeof PERFIS]

export const TIPOS_PRODUTO = {
  RACAO: 'racao',
  PADRAO: 'padrao'
} as const
export type TipoProduto = (typeof TIPOS_PRODUTO)[keyof typeof TIPOS_PRODUTO]

export const RESULTADOS_CONTATO = {
  RESPONDEU: 'respondeu',
  COMPROU: 'comprou',
  SEM_RESPOSTA: 'sem_resposta',
  ADIADO: 'adiado',
  PARAR: 'parar'
} as const
export type ResultadoContato = (typeof RESULTADOS_CONTATO)[keyof typeof RESULTADOS_CONTATO]

export const TIPOS_EVENTO = {
  COMPRA: 'compra',
  APLICACAO: 'aplicacao'
} as const
export type TipoEvento = (typeof TIPOS_EVENTO)[keyof typeof TIPOS_EVENTO]

export const NATUREZAS_EVENTO = {
  NORMAL: 'normal',
  CORRECAO: 'correcao',
  ESTORNO: 'estorno'
} as const
export type NaturezaEvento = (typeof NATUREZAS_EVENTO)[keyof typeof NATUREZAS_EVENTO]

export const STATUS_CICLO = {
  ABERTO: 'aberto',
  ENCERRADO: 'encerrado'
} as const
export type StatusCiclo = (typeof STATUS_CICLO)[keyof typeof STATUS_CICLO]

export const STATUS_ASSINATURA = {
  TESTE: 'teste',
  ATIVA: 'ativa',
  INADIMPLENTE: 'inadimplente',
  CANCELADA: 'cancelada'
} as const
export type StatusAssinatura = (typeof STATUS_ASSINATURA)[keyof typeof STATUS_ASSINATURA]

export const STATUS_LOJA = {
  ATIVA: 'ativa',
  BLOQUEADA: 'bloqueada',
  CANCELADA: 'cancelada'
} as const
export type StatusLoja = (typeof STATUS_LOJA)[keyof typeof STATUS_LOJA]

/** Planos de assinatura oferecidos . */
export const PLANOS = {
  ESSENCIAL: 'essencial',
  PRO: 'pro'
} as const
export type Plano = (typeof PLANOS)[keyof typeof PLANOS]

/** Valor mensal de cada plano, em centavos. */
export const VALOR_PLANOS: Record<Plano, number> = {
  [PLANOS.ESSENCIAL]: 10_000,
  [PLANOS.PRO]: 16_500
}

/** O que muda entre os planos. `null` = sem limite. Sem assinatura (teste), vale o Pro. */
export const LIMITES_PLANOS: Record<
  Plano,
  { usuarios: number | null; animais: number | null; mesesCalendario: number }
> = {
  [PLANOS.ESSENCIAL]: { usuarios: 2, animais: 500, mesesCalendario: 2 },
  [PLANOS.PRO]: { usuarios: null, animais: null, mesesCalendario: 12 }
}

/** Dias do teste grátis opt-in, concedido uma única vez por loja. */
export const DIAS_TESTE_GRATIS = 3

export const CANAIS_MENSAGEM = {
  WHATSAPP: 'whatsapp',
  SMS: 'sms',
  EMAIL: 'email'
} as const
export type CanalMensagem = (typeof CANAIS_MENSAGEM)[keyof typeof CANAIS_MENSAGEM]

export const ESTADOS_PLAQUETA = {
  EM_DIA: 'em_dia',
  CHAMAR_HOJE: 'chamar_hoje',
  ATRASADO: 'atrasado'
} as const
export type EstadoPlaqueta = (typeof ESTADOS_PLAQUETA)[keyof typeof ESTADOS_PLAQUETA]

/** Dias permitidos para adiamento de um contato. */
export const DIAS_ADIAMENTO = [1, 3, 7] as const
export type DiasAdiamento = (typeof DIAS_ADIAMENTO)[number]

/** Número máximo de tentativas de contato por ciclo. */
export const LIMITE_TENTATIVAS = 3
/** Janela, em dias, para considerar que o cliente "voltou a comprar". */
export const JANELA_VOLTOU_COMPRAR_DIAS = 30
/** Antecedência padrão, em dias, para chamar o cliente de volta. */
export const ANTECEDENCIA_PADRAO_DIAS = 3
/** Duração mínima de um produto, em dias. */
export const DURACAO_MIN_DIAS = 1
/** Duração máxima de um produto, em dias. */
export const DURACAO_MAX_DIAS = 3650
/** Limite máximo de itens por página. */
export const PAGINACAO_MAX = 100
