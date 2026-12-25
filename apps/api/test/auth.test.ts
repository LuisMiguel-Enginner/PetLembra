import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import {
  criarAmbiente,
  DONO_AMIGO_FIEL,
  entrarComo,
  LOJA_AMIGO_FIEL,
  type Ambiente
} from './ajuda/ambiente'

let ambiente: Ambiente
const app = createApp()

beforeAll(async () => {
  ambiente = await criarAmbiente()
})
afterAll(async () => {
  await ambiente.encerrar()
})

const json = (corpo: unknown, metodo = 'POST'): RequestInit => ({
  method: metodo,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(corpo)
})

/** Extrai o token de um link `<APP_URL>/convite?token=...` ou `.../redefinir-senha?token=...`. */
function tokenDoLink(link: string): string {
  const token = new URL(link).searchParams.get('token')
  if (!token) throw new Error(`Link sem token: ${link}`)
  return token
}

describe('POST /auth/login', () => {
  it('autentica o dono do seed e grava o cookie HttpOnly', async () => {
    const res = await app.request(
      '/api/v1/auth/login',
      json({ email: DONO_AMIGO_FIEL, senha: 'petlembra123' }),
      ambiente.env
    )
    expect(res.status).toBe(200)

    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toContain('petlembra_sessao=')
    expect(cookie.toLowerCase()).toContain('httponly')
    expect(cookie.toLowerCase()).toContain('samesite=lax')

    const corpo = (await res.json()) as { usuario: { email: string }; loja: { id: string } }
    expect(corpo.usuario.email).toBe(DONO_AMIGO_FIEL)
    expect(corpo.loja.id).toBe(LOJA_AMIGO_FIEL)
  })

  it('recusa senha incorreta com 401 genérico', async () => {
    const res = await app.request(
      '/api/v1/auth/login',
      json({ email: DONO_AMIGO_FIEL, senha: 'errada' }),
      ambiente.env
    )
    expect(res.status).toBe(401)
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('CREDENCIAIS_INVALIDAS')
  })

  it('não revela existência do e-mail: mesma resposta para e-mail inexistente', async () => {
    const res = await app.request(
      '/api/v1/auth/login',
      json({ email: 'ninguem@nada.com', senha: 'petlembra123' }),
      ambiente.env
    )
    expect(res.status).toBe(401)
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('CREDENCIAIS_INVALIDAS')
  })

  it('autentica o admin da plataforma com loja nula', async () => {
    const res = await app.request(
      '/api/v1/auth/login',
      json({ email: 'admin@petlembra.com.br', senha: 'petlembra123' }),
      ambiente.env
    )
    expect(res.status).toBe(200)
    const corpo = (await res.json()) as { usuario: { perfil: string }; loja: unknown }
    expect(corpo.usuario.perfil).toBe('admin_plataforma')
    expect(corpo.loja).toBeNull()
  })

  it('devolve erro por campo quando o corpo é inválido', async () => {
    const res = await app.request('/api/v1/auth/login', json({ email: 'x', senha: '' }), ambiente.env)
    expect(res.status).toBe(422)
    const corpo = (await res.json()) as { erro: { codigo: string; detalhes: { campos: object } } }
    expect(corpo.erro.codigo).toBe('VALIDACAO')
    expect(corpo.erro.detalhes.campos).toBeTruthy()
  })
})

describe('GET /auth/sessao e POST /auth/sair', () => {
  it('devolve a sessão atual e depois a encerra', async () => {
    const cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)

    const sessao = await app.request(
      '/api/v1/auth/sessao',
      { headers: { cookie } },
      ambiente.env
    )
    expect(sessao.status).toBe(200)
    const corpo = (await sessao.json()) as { usuario: { email: string } }
    expect(corpo.usuario.email).toBe(DONO_AMIGO_FIEL)

    const sair = await app.request('/api/v1/auth/sair', { method: 'POST' }, ambiente.env)
    expect(sair.status).toBe(200)
  })
})

describe('POST /auth/cadastro', () => {
  it('cria a loja, o dono e já devolve a sessão', async () => {
    const res = await app.request(
      '/api/v1/auth/cadastro',
      json({ nomeLoja: 'Pet Nova', nome: 'Ana', email: 'ana@nova.com', senha: 'senha12345' }),
      ambiente.env
    )
    expect(res.status).toBe(201)
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toContain('petlembra_sessao=')
    const corpo = (await res.json()) as {
      usuario: { email: string; perfil: string }
      loja: { nome: string; corBase: string; antecedenciaDias: number }
    }
    expect(corpo.usuario.email).toBe('ana@nova.com')
    expect(corpo.usuario.perfil).toBe('dono')
    expect(corpo.loja.nome).toBe('Pet Nova')
    expect(corpo.loja.antecedenciaDias).toBe(3)
  })

  it('recusa e-mail já cadastrado com 409', async () => {
    const res = await app.request(
      '/api/v1/auth/cadastro',
      json({ nomeLoja: 'Outra', nome: 'Bia', email: DONO_AMIGO_FIEL, senha: 'senha12345' }),
      ambiente.env
    )
    expect(res.status).toBe(409)
    const corpo = (await res.json()) as { erro: { codigo: string } }
    expect(corpo.erro.codigo).toBe('EMAIL_EM_USO')
  })
})

describe('Recuperação de senha', () => {
  it('responde igual exista ou não o e-mail (sem vazar cadastro)', async () => {
    const existente = await app.request(
      '/api/v1/auth/recuperar-senha',
      json({ email: DONO_AMIGO_FIEL }),
      ambiente.env
    )
    const inexistente = await app.request(
      '/api/v1/auth/recuperar-senha',
      json({ email: 'fantasma@nada.com' }),
      ambiente.env
    )
    expect(existente.status).toBe(200)
    expect(inexistente.status).toBe(200)
    expect(await existente.json()).toEqual(await inexistente.json())
  })

  it('usa o token uma única vez para redefinir a senha', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      const recuperar = await app.request(
        '/api/v1/auth/recuperar-senha',
        json({ email: DONO_AMIGO_FIEL }),
        ambiente.env
      )
      expect(recuperar.status).toBe(200)

      const registro = log.mock.calls
        .map((chamada) => String(chamada[0]))
        .map((texto) => {
          try {
            return JSON.parse(texto) as { evento?: string; link?: string }
          } catch {
            return {}
          }
        })
        .find((item) => item.evento === 'recuperacao_senha')
      expect(registro?.link).toBeTruthy()

      const token = tokenDoLink(registro?.link ?? '')

      const redefinir = await app.request(
        '/api/v1/auth/redefinir-senha',
        json({ token, novaSenha: 'novasenha123' }),
        ambiente.env
      )
      expect(redefinir.status).toBe(200)

      const loginNovo = await app.request(
        '/api/v1/auth/login',
        json({ email: DONO_AMIGO_FIEL, senha: 'novasenha123' }),
        ambiente.env
      )
      expect(loginNovo.status).toBe(200)

      const reusar = await app.request(
        '/api/v1/auth/redefinir-senha',
        json({ token, novaSenha: 'outrasenha123' }),
        ambiente.env
      )
      expect(reusar.status).toBe(400)
      const corpo = (await reusar.json()) as { erro: { codigo: string } }
      expect(corpo.erro.codigo).toBe('TOKEN_INVALIDO')
    } finally {
      log.mockRestore()
      // Restaura a senha de demonstração para não afetar outros arquivos de teste.
      await ambiente.db
        .prepare('UPDATE usuarios SET senha_hash = ?, senha_salt = ? WHERE email = ?')
        .bind('5FLyFr1TGCuMQf8NXibRE3w9ZDy3cKptKHDKWeu7L7Q=', 'I/D1A9kYkEWgwTqS4aYJGQ==', DONO_AMIGO_FIEL)
        .run()
    }
  })

  it('recusa token inexistente com 400', async () => {
    const res = await app.request(
      '/api/v1/auth/redefinir-senha',
      json({ token: 'token-que-nao-existe', novaSenha: 'novasenha123' }),
      ambiente.env
    )
    expect(res.status).toBe(400)
  })
})

describe('Convites', () => {
  it('cria o convite, aceita e permite login do atendente', async () => {
    const cookie = await entrarComo(app, ambiente.env, DONO_AMIGO_FIEL)

    const criar = await app.request(
      '/api/v1/usuarios/convites',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ email: 'atendente@amigofiel.com.br', perfil: 'atendente' })
      },
      ambiente.env
    )
    expect(criar.status).toBe(201)
    const criado = (await criar.json()) as { convite: { perfil: string }; link: string }
    expect(criado.convite.perfil).toBe('atendente')

    const token = tokenDoLink(criado.link)
    const aceitar = await app.request(
      '/api/v1/auth/convite',
      json({ token, nome: 'Atendente Novo', senha: 'senha12345' }),
      ambiente.env
    )
    expect(aceitar.status).toBe(201)
    const sessao = (await aceitar.json()) as { usuario: { perfil: string } }
    expect(sessao.usuario.perfil).toBe('atendente')

    const login = await app.request(
      '/api/v1/auth/login',
      json({ email: 'atendente@amigofiel.com.br', senha: 'senha12345' }),
      ambiente.env
    )
    expect(login.status).toBe(200)
  })
})
