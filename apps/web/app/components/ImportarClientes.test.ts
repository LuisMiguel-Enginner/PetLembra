import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ImportarClientes from '~/components/ImportarClientes.vue'

const cliente = {
  previaImportacao: vi.fn(),
  confirmarImportacao: vi.fn()
}

async function clicarBotao(wrapper: ReturnType<typeof mount>, texto: string) {
  const botao = wrapper.findAll('button').find((item) => item.text().includes(texto))
  expect(botao).toBeDefined()
  if (!botao) throw new Error(`Botão não encontrado: ${texto}`)
  await botao.trigger('click')
}

describe('ImportarClientes', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('analisa o CSV, mostra erros por linha e confirma somente as linhas válidas', async () => {
    cliente.previaImportacao.mockResolvedValue({
      totalLinhas: 2,
      linhasValidas: [
        {
          tutor: 'Maria',
          telefone: '+5511999990010',
          animal: 'Rex',
          produto: 'Ração',
          tipo: 'racao',
          dataCompra: '2026-01-10'
        }
      ],
      erros: [{ linha: 3, campo: 'telefone', mensagem: 'Telefone inválido.' }]
    })
    cliente.confirmarImportacao.mockResolvedValue({
      tutoresCriados: 1,
      animaisCriados: 1,
      produtosCriados: 1,
      comprasImportadas: 1,
      comprasIgnoradas: 0
    })

    const wrapper = mount(ImportarClientes, { props: { cliente } })
    const input = wrapper.get('input[type="file"]')
    const arquivo = new File(['csv'], 'clientes.csv', { type: 'text/csv' })
    Object.defineProperty(arquivo, 'text', { value: vi.fn().mockResolvedValue('conteudo CSV') })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [arquivo] })
    await input.trigger('change')

    await clicarBotao(wrapper, 'Analisar planilha')
    await flushPromises()

    expect(cliente.previaImportacao).toHaveBeenCalledWith(
      { csv: 'conteudo CSV' },
      expect.any(String)
    )
    expect(wrapper.text()).toContain('Linha 3 (telefone): Telefone inválido.')
    expect(wrapper.text()).toContain('Maria — +5511999990010')

    await clicarBotao(wrapper, 'Importar 1 compra')
    await flushPromises()

    expect(cliente.confirmarImportacao).toHaveBeenCalledTimes(1)
    const [dadosConfirmacao, chave] = cliente.confirmarImportacao.mock.calls[0] ?? []
    expect(dadosConfirmacao).toMatchObject({ confirmar: true })
    expect(dadosConfirmacao.linhas).toHaveLength(1)
    expect(dadosConfirmacao.linhas[0].tutor).toBe('Maria')
    expect(chave).toEqual(expect.any(String))
    expect(wrapper.text()).toContain('Importação concluída')
    expect(wrapper.text()).toContain('1 compra importada')
  })

  it('não oferece confirmação quando a prévia não tem linhas válidas', async () => {
    cliente.previaImportacao.mockResolvedValue({
      totalLinhas: 1,
      linhasValidas: [],
      erros: [{ linha: 2, mensagem: 'Informe o tutor.' }]
    })
    const wrapper = mount(ImportarClientes, { props: { cliente } })
    const input = wrapper.get('input[type="file"]')
    const arquivo = new File(['csv'], 'clientes.csv', { type: 'text/csv' })
    Object.defineProperty(arquivo, 'text', { value: vi.fn().mockResolvedValue('conteudo CSV') })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [arquivo] })
    await input.trigger('change')
    await clicarBotao(wrapper, 'Analisar planilha')
    await flushPromises()

    expect(wrapper.text()).toContain('Linha 2: Informe o tutor.')
    expect(wrapper.findAll('button').some((button) => button.text().includes('Importar'))).toBe(
      false
    )
    expect(cliente.confirmarImportacao).not.toHaveBeenCalled()
  })
})
