import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Campo from '~/components/ui/Campo.vue'

describe('Campo', () => {
  it('atualiza o v-model ao digitar', async () => {
    const wrapper = mount(Campo, { props: { rotulo: 'Nome', modelValue: '' } })
    await wrapper.find('input').setValue('Rex')

    const eventos = wrapper.emitted('update:modelValue')
    expect(eventos).toBeTruthy()
    expect(eventos![0]).toEqual(['Rex'])
  })

  it('liga o label ao input', () => {
    const wrapper = mount(Campo, { props: { rotulo: 'Nome', id: 'meu-campo' } })
    expect(wrapper.find('label').attributes('for')).toBe('meu-campo')
    expect(wrapper.find('input').attributes('id')).toBe('meu-campo')
  })

  it('gera um id quando não informado', () => {
    const wrapper = mount(Campo, { props: { rotulo: 'Nome' } })
    const id = wrapper.find('input').attributes('id')
    expect(id).toBeTruthy()
    expect(wrapper.find('label').attributes('for')).toBe(id)
  })

  it('quando há erro, marca aria-invalid e exibe a mensagem', () => {
    const wrapper = mount(Campo, {
      props: { rotulo: 'Nome', erro: 'Campo obrigatório' }
    })
    const input = wrapper.find('input')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('Campo obrigatório')
    expect(input.attributes('aria-describedby')).toContain('erro')
  })

  it('exibe a ajuda e a associa ao input', () => {
    const wrapper = mount(Campo, {
      props: { rotulo: 'Nome', ajuda: 'Como aparece na ficha' }
    })
    expect(wrapper.text()).toContain('Como aparece na ficha')
    expect(wrapper.find('input').attributes('aria-describedby')).toContain('ajuda')
  })
})
