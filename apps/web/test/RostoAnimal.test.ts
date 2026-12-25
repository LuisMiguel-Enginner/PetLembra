import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RostoAnimal from '~/components/RostoAnimal.vue'

function rostoDe(especie: string): string | undefined {
  const wrapper = mount(RostoAnimal, { props: { especie } })
  return wrapper.find('[data-rosto]').attributes('data-rosto')
}

describe('RostoAnimal', () => {
  it.each<[string, string]>([
    ['Cão', 'cachorro'],
    ['Poodle', 'cachorro'],
    ['Gato', 'gato'],
    ['Siamês', 'gato'],
    ['Calopsita', 'ave'],
    ['Papagaio', 'ave'],
    ['Coelho', 'coelho'],
    ['Cavalo', 'cavalo'],
    ['Vaca', 'bovino'],
    ['Carneiro', 'bovino']
  ])('para a espécie "%s" desenha o rosto "%s"', (especie, esperado) => {
    expect(rostoDe(especie)).toBe(esperado)
  })

  it('ignora acento e caixa ao casar a espécie', () => {
    expect(rostoDe('PÁSSARO')).toBe('ave')
    expect(rostoDe('éGUA')).toBe('cavalo')
  })

  it('usa a pata ("outro") quando a espécie é vazia ou desconhecida', () => {
    expect(rostoDe('')).toBe('outro')
    expect(rostoDe('Dragão')).toBe('outro')
  })

  it('renderiza um SVG acessível (aria-hidden)', () => {
    const wrapper = mount(RostoAnimal, { props: { especie: 'Gato' } })
    const svg = wrapper.find('svg')
    expect(svg.exists()).toBe(true)
    expect(svg.attributes('aria-hidden')).toBe('true')
  })
})
