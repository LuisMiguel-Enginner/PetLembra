import type { Convite, Loja, Perfil, StatusLoja, Usuario } from '@petlembra/shared'

/** Linhas cruas do banco (nomes de coluna em snake_case) e seus mapeadores. */

export interface LinhaUsuario {
  id: string
  loja_id: string | null
  nome: string
  email: string
  perfil: string
  ativo: number
  criado_em: string
}

export interface LinhaUsuarioComSenha extends LinhaUsuario {
  senha_hash: string
  senha_salt: string
}

export interface LinhaLoja {
  id: string
  nome: string
  cnpj: string | null
  telefone: string | null
  email: string | null
  antecedencia_dias: number
  cor_base: string
  cor_acao: string
  logo_url: string | null
  status: string
}

export interface LinhaConvite {
  id: string
  loja_id: string
  email: string
  perfil: string
  expira_em: string
  usado_em: string | null
}

export interface LinhaToken {
  id: string
  usuario_id: string
  expira_em: string
  usado_em: string | null
}

export const COLUNAS_USUARIO = 'id, loja_id, nome, email, perfil, ativo, criado_em'
export const COLUNAS_LOJA =
  'id, nome, cnpj, telefone, email, antecedencia_dias, cor_base, cor_acao, logo_url, status'

export function mapearUsuario(linha: LinhaUsuario): Usuario {
  return {
    id: linha.id,
    lojaId: linha.loja_id ?? '',
    nome: linha.nome,
    email: linha.email,
    perfil: linha.perfil as Perfil,
    ativo: linha.ativo === 1,
    criadoEm: linha.criado_em
  }
}

export function mapearLoja(linha: LinhaLoja): Loja {
  const loja: Loja = {
    id: linha.id,
    nome: linha.nome,
    antecedenciaDias: linha.antecedencia_dias,
    corBase: linha.cor_base,
    corAcao: linha.cor_acao,
    status: linha.status as StatusLoja
  }
  if (linha.cnpj) loja.cnpj = linha.cnpj
  if (linha.telefone) loja.telefone = linha.telefone
  if (linha.email) loja.email = linha.email
  if (linha.logo_url) loja.logoUrl = linha.logo_url
  return loja
}

export function mapearConvite(linha: LinhaConvite): Convite {
  const convite: Convite = {
    id: linha.id,
    email: linha.email,
    perfil: linha.perfil as 'dono' | 'atendente',
    expiraEm: linha.expira_em
  }
  if (linha.usado_em) convite.usadoEm = linha.usado_em
  return convite
}
