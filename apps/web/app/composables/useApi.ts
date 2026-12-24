import type { Periodo } from '@petlembra/shared'
import { criarClienteApi, type ParametrosListagem } from '~/lib/api/client'
import { MOCK_FILA, MOCK_PRODUTOS, MOCK_RESUMO_RELATORIO, MOCK_TUTORES } from '~/lib/api/mocks'

/**
 * Acesso à API do painel. Quando `usarMocks` estiver ligado, as telas de negócio
 * recebem os mocks tipados; quando desligado, falam com a API de verdade.
 *
 * OBSERVAÇÃO para o orquestrador: `usarMocks` ainda NÃO existe em
 * `runtimeConfig.public` (o `nuxt.config.ts` é de outra tarefa). Aqui ele é lido
 * com fallback `?? true`. Quando o arquivo de configuração for atualizado,
 * inclua `usarMocks: false` em produção.
 */
export function useApi() {
  const config = useRuntimeConfig()
  const publico = config.public as unknown as { apiBase: string; usarMocks?: boolean }
  const usarMocks = publico.usarMocks ?? true
  const cliente = criarClienteApi(publico.apiBase)

  return {
    usarMocks,
    /** Único endpoint com rota real hoje: GET /api/v1/saude. */
    buscarSaude: () => cliente.buscarSaude(),
    listarTutores: (params: ParametrosListagem = {}) =>
      usarMocks ? Promise.resolve(MOCK_TUTORES) : cliente.listarTutores(params),
    listarProdutos: (params: ParametrosListagem = {}) =>
      usarMocks ? Promise.resolve(MOCK_PRODUTOS) : cliente.listarProdutos(params),
    buscarFilaDoDia: () => (usarMocks ? Promise.resolve(MOCK_FILA) : cliente.buscarFilaDoDia()),
    obterResumoRelatorio: (periodo: Periodo) =>
      usarMocks ? Promise.resolve(MOCK_RESUMO_RELATORIO) : cliente.obterResumoRelatorio(periodo)
  }
}
