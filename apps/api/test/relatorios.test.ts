import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

interface RespostaResumo {
  avisados: number
  voltaram: number
  taxa: number
  periodo: { de: string; ate: string }
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

describe('GET /relatorios/resumo', () => {
  it('conta os contatos do período e devolve taxa entre 0 e 1', async () => {
    const res = await app.request(
      '/api/v1/relatorios/resumo?de=2026-12-01&ate=2026-12-31',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const resumo = (await res.json()) as RespostaResumo
    expect(resumo.avisados).toBeGreaterThanOrEqual(1)
    expect(resumo.taxa).toBeGreaterThanOrEqual(0)
    expect(resumo.taxa).toBeLessThanOrEqual(1)
    expect(resumo.periodo).toEqual({ de: '2026-12-01', ate: '2026-12-31' })
  })

  it('usa o período padrão (últimos 30 dias) quando o filtro é omitido', async () => {
    const res = await app.request(
      '/api/v1/relatorios/resumo',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const resumo = (await res.json()) as RespostaResumo
    expect(resumo.periodo.de <= resumo.periodo.ate).toBe(true)
    expect(resumo.avisados).toBeGreaterThanOrEqual(0)
  })

  it('devolve zeros no estado sem dados', async () => {
    const res = await app.request(
      '/api/v1/relatorios/resumo?de=2000-01-01&ate=2000-01-31',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const resumo = (await res.json()) as RespostaResumo
    expect(resumo).toEqual({
      avisados: 0,
      voltaram: 0,
      taxa: 0,
      periodo: { de: '2000-01-01', ate: '2000-01-31' }
    })
  })

  it('atribui o retorno ao contato mais recente do par animal+produto', async () => {
    const agora = new Date().toISOString()
    const inserir = (id: string, data: string) =>
      ambiente.db
        .prepare(
          `INSERT INTO contatos
             (id, loja_id, ciclo_id, tutor_id, animal_id, produto_id, data_contato,
              resultado, tentativa, voltou_a_comprar, criado_por, criado_em)
           VALUES (?, '11111111-1111-4111-8111-111111111111',
                   'f0000004-0000-4000-8000-000000000004',
                   'b1111111-1111-4111-8111-111111111111',
                   'c1111111-1111-4111-8111-111111111111',
                   'd1111111-1111-4111-8111-111111111111', ?, 'comprou', 1, 1,
                   'a1111111-1111-4111-8111-111111111111', ?)`
        )
        .bind(id, data, agora)
        .run()

    // Mesmo par (Rex / Ração Premium) com dois retornos em datas diferentes.
    await inserir(crypto.randomUUID(), '2026-11-01')
    await inserir(crypto.randomUUID(), '2026-11-10')

    const res = await app.request(
      '/api/v1/relatorios/resumo?de=2026-11-01&ate=2026-11-30',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(200)
    const resumo = (await res.json()) as RespostaResumo
    expect(resumo.avisados).toBe(2)
    // Só o contato mais recente (2026-11-10) é contado como retorno.
    expect(resumo.voltaram).toBe(1)
  })

  it('rejeita período invertido (de depois de ate) com 422', async () => {
    const res = await app.request(
      '/api/v1/relatorios/resumo?de=2026-12-25&ate=2026-12-01',
      { headers: { cookie } },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })

  it('exige sessão', async () => {
    const res = await app.request('/api/v1/relatorios/resumo', {}, ambiente.env)
    expect(res.status).toBe(401)
  })
})
