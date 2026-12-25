import { useState } from '#imports'

/**
 * Estado global do fluxo "Registrar compra".
 *
 * O botão central da navegação (menu lateral e barra inferior) abre o mesmo
 * fluxo de qualquer tela; o modal fica montado no layout padrão e observa
 * `aberto`. Como não há rota nova, o item escolhido vivia só em memória.
 */
export function useRegistroCompra() {
  const aberto = useState<boolean>('registro-compra-aberto', () => false)

  function abrir() {
    aberto.value = true
  }

  function fechar() {
    aberto.value = false
  }

  return { aberto, abrir, fechar }
}
