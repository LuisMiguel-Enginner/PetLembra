import { computed } from 'vue'
import { useRequestFetch, useRuntimeConfig, useState } from '#imports'
import {
  PERFIS,
  type AceitarConvite,
  type CadastroLoja,
  type Login,
  type Loja,
  type SessaoResposta,
  type Usuario
} from '@petlembra/shared'
import { criarClienteApi } from '~/lib/api/client'

/**
 * Sessão da loja autenticada (Onda 2).
 *
 * O cookie de sessão é HttpOnly e pertence à API; por isso o estado vive aqui em
 * `useState` e é reconstruído por `carregar()` a partir de `GET /auth/sessao`.
 * No SSR, `useRequestFetch` repassa o cookie recebido, então um recarregamento
 * de página continua logado.
 */
export function useSessao() {
  const config = useRuntimeConfig()
  const apiBase = import.meta.server
    ? (config.apiBase as string)
    : (config.public as { apiBase: string }).apiBase
  const cliente = criarClienteApi(apiBase, useRequestFetch())

  const usuario = useState<Usuario | null>('sessao-usuario', () => null)
  const loja = useState<Loja | null>('sessao-loja', () => null)
  const carregada = useState<boolean>('sessao-carregada', () => false)

  const estaLogado = computed(() => usuario.value !== null && loja.value !== null)
  const ehAdmin = computed(() => usuario.value?.perfil === PERFIS.ADMIN_PLATAFORMA)

  function aplicar(sessao: SessaoResposta) {
    usuario.value = sessao.usuario
    loja.value = sessao.loja
    carregada.value = true
  }

  function limpar() {
    usuario.value = null
    loja.value = null
    carregada.value = true
  }

  /** Carrega a sessão do servidor uma única vez. Devolve `true` se há sessão. */
  async function carregar(): Promise<boolean> {
    if (carregada.value) return estaLogado.value
    try {
      aplicar(await cliente.buscarSessao())
    } catch {
      limpar()
    }
    return estaLogado.value
  }

  async function entrar(dados: Login) {
    aplicar(await cliente.entrar(dados))
  }

  async function cadastrar(dados: CadastroLoja) {
    aplicar(await cliente.cadastrar(dados))
  }

  async function aceitarConvite(dados: AceitarConvite) {
    aplicar(await cliente.aceitarConvite(dados))
  }

  async function sair() {
    try {
      await cliente.sair()
    } finally {
      limpar()
    }
  }

  /** Atualiza a loja em memória após um PATCH (usado pelos formulários de loja). */
  function definirLoja(nova: Loja) {
    loja.value = nova
  }

  return {
    usuario,
    loja,
    estaLogado,
    ehAdmin,
    carregada,
    carregar,
    limpar,
    entrar,
    cadastrar,
    aceitarConvite,
    sair,
    definirLoja
  }
}
