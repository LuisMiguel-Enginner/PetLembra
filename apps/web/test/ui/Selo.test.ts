import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Selo from '~/components/ui/Selo.vue'

type Estado = 'em_dia' | 'chamar_hoje' | 'atrasado' | 'neutro'

describe('Selo', () => {
  it.each<[Estado, string]>([
    ['em_dia', 'Em dia'],
    ['chamar_hoje', 'Chamar hoje'],
    ['atrasado', 'Atrasado'],
    ['neutro', '—']
  ])('o estado %s mostra o texto "%s"', (estado, texto) => {
    const wrapper = mount(Selo, { props: { estado } })
    expect(wrapper.text()).toBe(texto)
  })

  it('usa o texto informado quando fornecido', () => {
    const wrapper = mount(Selo, { props: { estado: 'atrasado', texto: '3 dias' } })
    expect(wrapper.text()).toBe('3 dias')
  })

  it('nunca depende só da cor: sempre há texto', () => {
    const wrapper = mount(Selo)
    expect(wrapper.text().length).toBeGreaterThan(0)
  })
})
