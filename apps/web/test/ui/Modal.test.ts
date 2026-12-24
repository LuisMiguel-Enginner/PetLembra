import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Modal from '~/components/ui/Modal.vue'

function dialogo() {
  return document.body.querySelector('[role="dialog"]')
}

describe('Modal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('não renderiza quando aberto é falso', () => {
    const wrapper = mount(Modal, { props: { aberto: false, titulo: 'Chamar' } })
    expect(dialogo()).toBeNull()
    wrapper.unmount()
  })

  it('renderiza com role dialog quando aberto', () => {
    const wrapper = mount(Modal, {
      props: { aberto: true, titulo: 'Chamar cliente', descricao: 'Confirme a mensagem.' }
    })
    const painel = dialogo()
    expect(painel).not.toBeNull()
    expect(painel!.getAttribute('aria-modal')).toBe('true')
    expect(painel!.textContent).toContain('Chamar cliente')
    expect(painel!.textContent).toContain('Confirme a mensagem.')
    wrapper.unmount()
  })

  it('emite fechar ao pressionar Esc', async () => {
    const wrapper = mount(Modal, { props: { aberto: true, titulo: 'Chamar' } })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('fechar')).toBeTruthy()
    wrapper.unmount()
  })

  it('emite fechar ao clicar no fundo', async () => {
    const wrapper = mount(Modal, { props: { aberto: true, titulo: 'Chamar' } })
    const fundo = document.body.querySelector('.fixed') as HTMLElement
    fundo.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('fechar')).toBeTruthy()
    wrapper.unmount()
  })

  it('renderiza os slots de conteúdo e ações', () => {
    const wrapper = mount(Modal, {
      props: { aberto: true, titulo: 'Chamar' },
      slots: {
        default: '<p>Corpo do modal</p>',
        acoes: '<button>Ação</button>'
      },
      attachTo: document.body
    })
    const painel = dialogo()
    expect(painel!.textContent).toContain('Corpo do modal')
    expect(painel!.textContent).toContain('Ação')
    wrapper.unmount()
  })
})
