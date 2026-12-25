import { useState } from '#imports'
import type { ItemFila } from '@petlembra/shared'

/**
 * Item da fila escolhido para contato (F11). A tela de contato monta a conversa
 * a partir dele, evitando uma rota extra de ciclo na API. Quando não houver item
 * (acesso direto pela URL), a tela cai de volta para a fila do dia.
 */
export function useContatoPendente() {
  const item = useState<ItemFila | null>('contato-pendente', () => null)

  function definir(novo: ItemFila) {
    item.value = novo
  }

  function limpar() {
    item.value = null
  }

  return { item, definir, limpar }
}
