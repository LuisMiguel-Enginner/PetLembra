import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Botao from '~/components/ui/Botao.vue'

describe('Botao', () => {
  it('emite clique', async () => {
    const wrapper = mount(Botao)
    await wrapper.trigger('click')
    expect(wrapper.emitted('click')).toBeTruthy()
  })

  it('quando carregando desabilita e mostra o texto de carregamento', () => {
    const wrapper = mount(Botao, { props: { carregando: true } })
    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toContain('Enviando')
  })

  it('aplica a classe da variante secundario', () => {
    const wrapper = mount(Botao, { props: { variante: 'secundario' } })
    expect(wrapper.classes()).toContain('bg-gema')
    expect(wrapper.classes()).toContain('text-tinta')
  })

  it('aplica a classe da variante primario por padrão', () => {
    const wrapper = mount(Botao)
    expect(wrapper.attributes('type')).toBe('button')
    expect(wrapper.classes()).toContain('bg-indigo')
  })

  it('aceita class externa para sobrescrever estilo', () => {
    const wrapper = mount(Botao, { attrs: { class: 'minha-classe' } })
    expect(wrapper.classes()).toContain('minha-classe')
  })

  it('respeita a variante perigo e larguraTotal', () => {
    const wrapper = mount(Botao, { props: { variante: 'perigo', larguraTotal: true } })
    expect(wrapper.classes()).toContain('bg-coral')
    expect(wrapper.classes()).toContain('w-full')
  })
})
