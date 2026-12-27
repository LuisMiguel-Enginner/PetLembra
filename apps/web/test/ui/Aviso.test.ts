import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Aviso from '~/components/ui/Aviso.vue'

describe('Aviso', () => {
  it('usa role alert para erro', () => {
    const wrapper = mount(Aviso, { props: { tipo: 'erro' } })
    expect(wrapper.attributes('role')).toBe('alert')
    expect(wrapper.classes()).toContain('text-tinta')
  })

  it('usa role alert para atenção', () => {
    const wrapper = mount(Aviso, { props: { tipo: 'atencao' } })
    expect(wrapper.attributes('role')).toBe('alert')
  })

  it('usa role status para info', () => {
    const wrapper = mount(Aviso, { props: { tipo: 'info' } })
    expect(wrapper.attributes('role')).toBe('status')
  })

  it('usa role status para sucesso', () => {
    const wrapper = mount(Aviso, { props: { tipo: 'sucesso' } })
    expect(wrapper.attributes('role')).toBe('status')
  })

  it('renderiza título e corpo', () => {
    const wrapper = mount(Aviso, {
      props: { tipo: 'info', titulo: 'Lembrete' },
      slots: { default: 'Faltam 3 clientes para chamar.' }
    })
    expect(wrapper.text()).toContain('Lembrete')
    expect(wrapper.text()).toContain('Faltam 3 clientes para chamar.')
  })
})
