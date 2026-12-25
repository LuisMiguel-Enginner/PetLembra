import { useRequestFetch, useRuntimeConfig } from '#imports'
import { criarClienteApi } from '~/lib/api/client'

/**
 * Acesso à API do painel a partir das telas (Onda 3).
 *
 * Usa `useRequestFetch` para que as chamadas durante o SSR repassem o cookie de
 * sessão (HttpOnly, que pertence à API); no navegador o `apiBase` relativo passa
 * pelo proxy do Nuxt. As telas de negócio falam com a API real; os mocks tipados
 * de `~/lib/api/mocks` ficaram como referência dos contratos.
 */
export function useApi() {
  const config = useRuntimeConfig()
  const apiBase = import.meta.server
    ? (config.apiBase as string)
    : (config.public as { apiBase: string }).apiBase
  return criarClienteApi(apiBase, useRequestFetch())
}
