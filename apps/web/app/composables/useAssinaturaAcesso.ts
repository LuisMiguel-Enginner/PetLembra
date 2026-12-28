import { useState } from '#imports'
import {
  STATUS_ASSINATURA,
  type Assinatura
} from '@petlembra/shared'
import { compararDatas, hojeSaoPaulo } from '~/utils/datas'

interface CacheAcessoAssinatura {
  lojaId: string
  assinatura: Assinatura | null
  expiraEm: number
}

const DURACAO_CACHE_MS = 30_000

/** Reutiliza a última verificação de acesso entre navegações próximas. */
export function useAssinaturaAcesso() {
  const cache = useState<CacheAcessoAssinatura | null>('acesso-assinatura', () => null)

  function guardar(lojaId: string, assinatura: Assinatura | null) {
    cache.value = {
      lojaId,
      assinatura,
      expiraEm: Date.now() + DURACAO_CACHE_MS
    }
  }

  function precisaAtualizar(lojaId: string): boolean {
    return (
      !cache.value ||
      cache.value.lojaId !== lojaId ||
      cache.value.expiraEm <= Date.now()
    )
  }

  function motivoBloqueio(lojaId: string): string | null {
    const assinatura = cache.value?.lojaId === lojaId ? cache.value.assinatura : null
    if (!assinatura) return 'sem-assinatura'
    if (
      assinatura.status === STATUS_ASSINATURA.ATIVA ||
      (assinatura.status === STATUS_ASSINATURA.TESTE &&
        assinatura.trialAte !== undefined &&
        compararDatas(assinatura.trialAte, hojeSaoPaulo()) >= 0)
    ) {
      return null
    }
    if (assinatura.status === STATUS_ASSINATURA.TESTE) return 'teste-expirado'
    if (assinatura.status === STATUS_ASSINATURA.CANCELADA) return 'assinatura-cancelada'
    return 'pagamento-pendente'
  }

  return { guardar, precisaAtualizar, motivoBloqueio }
}
