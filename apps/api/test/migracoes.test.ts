import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarAmbiente, type Ambiente } from './ajuda/ambiente'

describe('migrações de produção', () => {
  let ambiente: Ambiente

  beforeAll(async () => {
    ambiente = await criarAmbiente({ incluirSeeds: false })
  })

  afterAll(async () => {
    await ambiente.encerrar()
  })

  it('cria o esquema sem inserir usuários de demonstração', async () => {
    const usuarios = await ambiente.db
      .prepare('SELECT COUNT(*) AS total FROM usuarios')
      .first<{ total: number }>()

    expect(usuarios?.total).toBe(0)
  })
})
