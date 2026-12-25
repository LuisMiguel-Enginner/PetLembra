// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import Modal from '~/components/ui/Modal.vue'

/**
 * Reproduz o erro 500 de abrir `/tutores` ou `/produtos` direto: no servidor não
 * existe `document`, e o `watch(..., { immediate: true })` do Modal chamava
 * `document.activeElement`/`removeEventListener` durante a renderização SSR.
 */
describe('Modal (SSR)', () => {
  it('não usa document durante a renderização no servidor (fechado)', async () => {
    expect(typeof document).toBe('undefined')

    const app = createSSRApp({
      render: () => h(Modal, { aberto: false, titulo: 'Novo tutor' })
    })

    const html = await renderToString(app)
    expect(typeof html).toBe('string')
  })

  it('não usa document durante a renderização no servidor (aberto)', async () => {
    expect(typeof document).toBe('undefined')

    const app = createSSRApp({
      render: () =>
        h(
          Modal,
          { aberto: true, titulo: 'Novo montar', descricao: 'Confirme.' },
          { default: () => h('p', 'Corpo do modal') }
        )
    })

    const contexto: Record<string, unknown> = {}
    const html = await renderToString(app, contexto)
    expect(typeof html).toBe('string')

    // O conteúdo é teleportado para `body`; em SSR fica no contexto de teleports.
    const teleports = contexto.teleports as Record<string, string> | undefined
    expect(teleports?.body ?? '').toContain('Corpo do modal')
  })
})
