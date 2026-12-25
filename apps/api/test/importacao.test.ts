import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { PreviaImportacao, ResultadoImportacao } from '@petlembra/shared'
import { createApp } from '../src/app'
import {
  criarAmbiente,
  DONO_AMIGO_FIEL,
  DONO_BOI_FORTE,
  LOJA_AMIGO_FIEL,
  entrarComo,
  type Ambiente
} from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

/** Cabeçalho + 3 linhas: a do meio tem telefone inválido; a última usa DD/MM/AAAA e MAIÚSCULAS. */
const CSV = [
  'tutor,telefone,animal,produto,tipo,dataCompra,duracaoDias',
  'Maria Importada,11999990010,Rex Importado,Ração Importada,racao,2026-01-10,30',
  'João Importado,telefone-ruim,Mia Importada,Vacina Importada,padrao,2026-01-11,',
  'Ana Importada,11999990012,Luna Importada,Antipulgas Importado,PADRAO,11/01/2026,30'
].join('\n')

async function pedirPrevia(csv: string): Promise<PreviaImportacao> {
  const res = await app.request(
    '/api/v1/importacao/previa',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ csv })
    },
    ambiente.env
  )
  expect(res.status).toBe(200)
  return (await res.json()) as PreviaImportacao
}

describe('POST /importacao/previa', () => {
  it('devolve as linhas válidas e um erro por linha inválida', async () => {
    const previa = await pedirPrevia(CSV)

    expect(previa.totalLinhas).toBe(3)
    expect(previa.linhasValidas).toHaveLength(2)
    expect(previa.erros).toHaveLength(1)

    expect(previa.erros[0]?.linha).toBe(3)
    expect(previa.erros[0]?.campo).toBe('telefone')

    // A terceira linha (física 4) foi normalizada: tipo minúsculo, data e telefone.
    const ultima = previa.linhasValidas[1]
    expect(ultima?.tipo).toBe('padrao')
    expect(ultima?.dataCompra).toBe('2026-01-11')
    expect(ultima?.telefone).toBe('+5511999990012')
  })

  it('recusa um CSV sem cabeçalho obrigatório', async () => {
    const res = await app.request(
      '/api/v1/importacao/previa',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ csv: 'animal,produto\nRex,Ração' })
      },
      ambiente.env
    )
    expect(res.status).toBe(422)
  })
})

describe('POST /importacao/confirmar', () => {
  it('importa as compras e não duplica ao reenviar o mesmo corpo', async () => {
    const previa = await pedirPrevia(CSV)
    const corpo = JSON.stringify({ confirmar: true, linhas: previa.linhasValidas })

    const enviar = () =>
      app.request(
        '/api/v1/importacao/confirmar',
        { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: corpo },
        ambiente.env
      )

    const primeira = await enviar()
    expect(primeira.status).toBe(200)
    const r1 = (await primeira.json()) as ResultadoImportacao
    expect(r1.comprasImportadas).toBe(2)
    expect(r1.tutoresCriados).toBe(2)
    expect(r1.animaisCriados).toBe(2)
    expect(r1.produtosCriados).toBe(2)

    const segunda = await enviar()
    expect(segunda.status).toBe(200)
    const r2 = (await segunda.json()) as ResultadoImportacao
    expect(r2.comprasImportadas).toBe(0)
    expect(r2.comprasIgnoradas).toBe(2)
  })
})

describe('isolamento entre lojas', () => {
  it('exibe o tutor importado na loja da sessão e o esconde das demais', async () => {
    const csv = [
      'tutor,telefone,animal,produto,tipo,dataCompra,duracaoDias',
      'Isolada Importada,11988887777,Pingo Importado,Ração Isolada,racao,2026-02-01,30'
    ].join('\n')

    const previa = await pedirPrevia(csv)
    const resConfirmar = await app.request(
      '/api/v1/importacao/confirmar',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ confirmar: true, linhas: previa.linhasValidas })
      },
      ambiente.env
    )
    expect(resConfirmar.status).toBe(200)
    const resultado = (await resConfirmar.json()) as ResultadoImportacao
    expect(resultado.comprasImportadas).toBe(1)

    // Visível para a loja 1 (Amigo Fiel), com o lojaId correto.
    const listaAmigo = await app.request(
      '/api/v1/tutores?termo=Isolada',
      { headers: { cookie } },
      ambiente.env
    )
    const corpoAmigo = (await listaAmigo.json()) as {
      itens: { nome: string; lojaId: string }[]
      total: number
    }
    const importado = corpoAmigo.itens.find((tutor) => tutor.nome === 'Isolada Importada')
    expect(importado?.lojaId).toBe(LOJA_AMIGO_FIEL)

    // Invisível para a loja 2 (Boi Forte).
    const cookieBoi = await entrarComo(app, ambiente.env, DONO_BOI_FORTE)
    const listaBoi = await app.request(
      '/api/v1/tutores?termo=Isolada',
      { headers: { cookie: cookieBoi } },
      ambiente.env
    )
    const corpoBoi = (await listaBoi.json()) as { itens: unknown[]; total: number }
    expect(corpoBoi.total).toBe(0)
  })
})
