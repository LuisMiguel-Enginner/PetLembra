import { computed } from 'vue'
import { useCookie, useState } from '#imports'
import type { SessaoResposta } from '@petlembra/shared'

/**
 * Estado de sessão da loja autenticada.
 *
 * Onda 1 (esta): sessão apenas local, guardada em cookie, com dados de demonstração.
 * NÃO há senha nem chamada real de API aqui — o login de verdade (verificação de
 * credenciais e de token no servidor) é a tarefa F4, na Onda 2.
 */
export function useSessao() {
  const cookie = useCookie<SessaoResposta | null>('petlembra-sessao', {
    default: () => null,
    sameSite: 'lax',
    path: '/'
  })

  const usuario = useState<SessaoResposta['usuario'] | null>(
    'sessao-usuario',
    () => cookie.value?.usuario ?? null
  )
  const loja = useState<SessaoResposta['loja'] | null>(
    'sessao-loja',
    () => cookie.value?.loja ?? null
  )

  const estaLogado = computed(() => usuario.value !== null && loja.value !== null)

  function entrar(sessao: SessaoResposta) {
    usuario.value = sessao.usuario
    loja.value = sessao.loja
    cookie.value = { usuario: sessao.usuario, loja: sessao.loja }
  }

  function sair() {
    usuario.value = null
    loja.value = null
    cookie.value = null
  }

  return { usuario, loja, estaLogado, entrar, sair }
}
