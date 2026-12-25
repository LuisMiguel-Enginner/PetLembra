import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'

function movimentoReduzido(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

describe('Plaqueta', () => {
  it('renderiza o nome informado', () => {
    const wrapper = mount(Plaqueta, { props: { nome: 'Thor' } })
    expect(wrapper.text()).toContain('Thor')
  })

  it('exibe o texto de estado correspondente para cada estado', async () => {
    const wrapper = mount(Plaqueta, { props: { nome: 'Thor', estado: 'em_dia' } })
    expect(wrapper.text()).toContain('Em dia')

    await wrapper.setProps({ estado: 'chamar_hoje' })
    expect(wrapper.text()).toContain('Chamar hoje')

    await wrapper.setProps({ estado: 'atrasado' })
    expect(wrapper.text()).toContain('Atrasado')
  })

  it('limita o progresso ao intervalo 0..1 sem quebrar', () => {
    const acima = mount(Plaqueta, { props: { nome: 'Thor', progresso: 5 } })
    expect(acima.attributes('data-progresso')).toBe('1')
    expect(acima.find('svg').exists()).toBe(true)

    const abaixo = mount(Plaqueta, { props: { nome: 'Thor', progresso: -3 } })
    expect(abaixo.attributes('data-progresso')).toBe('0')

    const invalido = mount(Plaqueta, {
      props: { nome: 'Thor', progresso: Number.NaN }
    })
    expect(invalido.attributes('data-progresso')).toBe('0')
  })

  it('marca o estado de atraso também em texto, não só por cor', () => {
    const wrapper = mount(Plaqueta, { props: { nome: 'Thor', estado: 'atrasado' } })
    expect(wrapper.text()).toContain('Atrasado')
  })

  it('renderiza a medalha com aro e anel de ciclo', () => {
    const wrapper = mount(Plaqueta, { props: { nome: 'Thor' } })
    expect(wrapper.find('svg').exists()).toBe(true)
    expect(wrapper.findAll('svg circle').length).toBeGreaterThan(1)
  })

  it('mostra a data de contato de forma legível quando informada', () => {
    const wrapper = mount(Plaqueta, {
      props: { nome: 'Thor', dataContato: '12/03/2026' }
    })
    expect(wrapper.text()).toContain('12/03/2026')
  })

  it('expõe nome, produto e estado no rótulo acessível', () => {
    const wrapper = mount(Plaqueta, {
      props: { nome: 'Thor', produto: 'Ração Premium', estado: 'chamar_hoje' }
    })
    expect(wrapper.find('svg').attributes('aria-label')).toBe(
      'Thor, Ração Premium — Chamar hoje'
    )
  })

  it('anima uma vez ao registrar a compra, respeitando movimento reduzido', async () => {
    const wrapper = mount(Plaqueta, { props: { nome: 'Thor', animar: false } })
    expect(wrapper.classes()).not.toContain('animate-balancar')

    await wrapper.setProps({ animar: true })
    await nextTick()

    if (movimentoReduzido()) {
      expect(wrapper.find('svg').exists()).toBe(true)
      expect(wrapper.classes()).not.toContain('animate-balancar')
    } else {
      expect(wrapper.classes()).toContain('animate-balancar')
    }
  })

  it('mantém nome e produto completos e legíveis', () => {
    const nome = 'Mel da Serra'
    const produto = 'Ração natural para cães adultos'
    const wrapper = mount(Plaqueta, { props: { nome, produto } })
    expect(wrapper.text()).toContain(nome)
    expect(wrapper.text()).toContain(produto)
  })
})
