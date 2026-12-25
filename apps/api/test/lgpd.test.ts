import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { criarAmbiente, DONO_AMIGO_FIEL, entrarComo, type Ambiente } from './ajuda/ambiente'

const app = createApp()
let ambiente: Ambiente
let cookie: string

/** Tutor 'Maria Souza' (loja Amigo Fiel) do seed. */
const TUTOR_MARIA = 'b1111111-1111-4111-8111-111111111111'
/** Tutor 'João Pereira' (loja Amigo Fiel) — tem contato gravado com mensagem. */
const TUTOR_JOAO = 'b2222222-2222-4222-8222-222222222222'
/** Tutor 'Carlos Mendes' de OUTRA loja (Boi Forte). */
const TUTOR_OUTRA_LOJA = 'b4444444-4444-4444-8444-444444444444'
/** Tutor inexistente. */
const TUTOR_INEXISTENTE = 'b9999999-9999-4999-8999-999999999999'

interface CorpoTutor {
  id: string
  nome: string
  telefone: string
  email?: string
  ativo: boolean
  consentimento: boolean
}

interface CorpoExportacao {
  tutor: CorpoTutor
  animais: Array<{ id: string; tutorId: string }>
  exportadoEm: string
}

beforeAll(async () => {
  ambiente = await criarAmbiente()
  cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)
})
afterAll(async () => {
  await ambiente.encerrar()
})

/** Faz um POST autenticado com o cookie do dono. */
function post(rota: string, corpo: unknown, options?: { cookie?: string | null }) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  const c = options && 'cookie' in options ? options.cookie : cookie
  if (c) headers.cookie = c
  return app.request(
    `/api/v1${rota}`,
    { method: 'POST', headers, body: JSON.stringify(corpo) },
    ambiente.env
  )
}

describe('POST /lgpd/exportar', () => {
  it('devolve os dados pessoais do titular com seus animais', async () => {
    const res = await post('/lgpd/exportar', { tutorId: TUTOR_MARIA })
    expect(res.status).toBe(200)
    const corpo = (await res.json()) as CorpoExportacao

    expect(corpo.tutor.id).toBe(TUTOR_MARIA)
    expect(Array.isArray(corpo.animais)).toBe(true)
    expect(corpo.animais).toHaveLength(2)
    expect(corpo.animais.every((a) => a.tutorId === TUTOR_MARIA)).toBe(true)
    expect(Number.isNaN(Date.parse(corpo.exportadoEm))).toBe(false)
  })

  it('registra auditoria da exportação sem PII nos detalhes', async () => {
    const { results } = await ambiente.db
      .prepare(`SELECT acao, detalhes FROM auditoria WHERE acao = 'exportar_dados_pessoais'`)
      .all<{ acao: string; detalhes: string | null }>()
    expect(results.length).toBeGreaterThan(0)

    const detalhes = results[0]?.detalhes ?? ''
    expect(detalhes).not.toContain('Maria')
    expect(detalhes).not.toContain('maria.souza@exemplo.com')
    expect(detalhes).not.toContain('11999990001')
  })

  it('não encontra tutor inexistente', async () => {
    const res = await post('/lgpd/exportar', { tutorId: TUTOR_INEXISTENTE })
    expect(res.status).toBe(404)
  })

  it('isola a loja: tutor de outra loja responde 404', async () => {
    const res = await post('/lgpd/exportar', { tutorId: TUTOR_OUTRA_LOJA })
    expect(res.status).toBe(404)
  })
})

describe('POST /lgpd/parar', () => {
  it('revoga o consentimento do titular', async () => {
    const res = await post('/lgpd/parar', { tutorId: TUTOR_MARIA })
    expect(res.status).toBe(200)
    const corpo = (await res.json()) as { mensagem: string }
    expect(corpo.mensagem).toBeTruthy()

    const linha = await ambiente.db
      .prepare('SELECT consentimento FROM tutores WHERE id = ?')
      .bind(TUTOR_MARIA)
      .first<{ consentimento: number }>()
    expect(linha?.consentimento).toBe(0)
  })

  it('não encontra tutor inexistente', async () => {
    const res = await post('/lgpd/parar', { tutorId: TUTOR_INEXISTENTE })
    expect(res.status).toBe(404)
  })
})

describe('POST /lgpd/excluir', () => {
  it('anonimiza o titular e limpa a PII das mensagens', async () => {
    const res = await post('/lgpd/excluir', { confirmar: true, tutorId: TUTOR_JOAO })
    expect(res.status).toBe(200)

    const tutor = await ambiente.db
      .prepare('SELECT nome, telefone, email, ativo, consentimento FROM tutores WHERE id = ?')
      .bind(TUTOR_JOAO)
      .first<{
        nome: string
        telefone: string
        email: string | null
        ativo: number
        consentimento: number
      }>()
    expect(tutor?.nome).toBe('Titular removido')
    expect(tutor?.telefone).toBe('+5500000000000')
    expect(tutor?.email).toBeNull()
    expect(tutor?.ativo).toBe(0)
    expect(tutor?.consentimento).toBe(0)

    const contatos = await ambiente.db
      .prepare('SELECT mensagem FROM contatos WHERE tutor_id = ?')
      .bind(TUTOR_JOAO)
      .all<{ mensagem: string | null }>()
    expect(contatos.results.length).toBeGreaterThan(0)
    expect(contatos.results.every((linha) => linha.mensagem === null)).toBe(true)
  })

  it('não encontra tutor inexistente', async () => {
    const res = await post('/lgpd/excluir', { confirmar: true, tutorId: TUTOR_INEXISTENTE })
    expect(res.status).toBe(404)
  })
})

describe('POST /lgpd (autenticação)', () => {
  it('exportar sem cookie responde 401', async () => {
    const res = await post('/lgpd/exportar', { tutorId: TUTOR_MARIA }, { cookie: null })
    expect(res.status).toBe(401)
  })

  it('parar sem cookie responde 401', async () => {
    const res = await post('/lgpd/parar', { tutorId: TUTOR_MARIA }, { cookie: null })
    expect(res.status).toBe(401)
  })

  it('excluir sem cookie responde 401', async () => {
    const res = await post('/lgpd/excluir', { confirmar: true, tutorId: TUTOR_JOAO }, { cookie: null })
    expect(res.status).toBe(401)
  })
})
