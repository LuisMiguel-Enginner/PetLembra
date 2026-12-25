import type {
  Animal,
  Assinatura,
  CanalMensagem,
  Ciclo,
  Contato,
  Convite,
  Evento,
  Loja,
  ModeloMensagem,
  NaturezaEvento,
  Perfil,
  Plano,
  Porte,
  Produto,
  ResultadoContato,
  SexoAnimal,
  StatusAssinatura,
  StatusCiclo,
  StatusLoja,
  TipoEvento,
  TipoProduto,
  Tutor,
  Usuario
} from '@petlembra/shared'
import { calcularProgresso } from './ciclos'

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

// Tutores --------------------------------------------------------------------

export interface LinhaTutor {
  id: string
  loja_id: string
  nome: string
  telefone: string
  email: string | null
  consentimento: number
  consentimento_em: string | null
  ativo: number
}

export const COLUNAS_TUTOR =
  'id, loja_id, nome, telefone, email, consentimento, consentimento_em, ativo'

export function mapearTutor(linha: LinhaTutor): Tutor {
  const tutor: Tutor = {
    id: linha.id,
    lojaId: linha.loja_id,
    nome: linha.nome,
    telefone: linha.telefone,
    consentimento: linha.consentimento === 1,
    ativo: linha.ativo === 1
  }
  if (linha.email) tutor.email = linha.email
  if (linha.consentimento_em) tutor.consentimentoEm = linha.consentimento_em
  return tutor
}

// Animais --------------------------------------------------------------------

export interface LinhaAnimal {
  id: string
  loja_id: string
  tutor_id: string
  nome: string
  especie: string | null
  raca: string | null
  porte: string | null
  nascimento: string | null
  sexo: string | null
  ativo: number
}

export const COLUNAS_ANIMAL =
  'id, loja_id, tutor_id, nome, especie, raca, porte, nascimento, sexo, ativo'

export function mapearAnimal(linha: LinhaAnimal): Animal {
  const animal: Animal = {
    id: linha.id,
    lojaId: linha.loja_id,
    tutorId: linha.tutor_id,
    nome: linha.nome
  }
  if (linha.especie) animal.especie = linha.especie
  if (linha.raca) animal.raca = linha.raca
  if (linha.porte) animal.porte = linha.porte as Porte
  if (linha.nascimento) animal.nascimento = linha.nascimento
  if (linha.sexo) animal.sexo = linha.sexo as SexoAnimal
  return animal
}

// Produtos -------------------------------------------------------------------

export interface LinhaProduto {
  id: string
  loja_id: string
  nome: string
  tipo: string
  duracao_dias: number
  ativo: number
}

export const COLUNAS_PRODUTO = 'id, loja_id, nome, tipo, duracao_dias, ativo'

export function mapearProduto(linha: LinhaProduto): Produto {
  return {
    id: linha.id,
    lojaId: linha.loja_id,
    nome: linha.nome,
    tipo: linha.tipo as TipoProduto,
    duracaoDias: linha.duracao_dias,
    ativo: linha.ativo === 1
  }
}

// Eventos --------------------------------------------------------------------

export interface LinhaEvento {
  id: string
  loja_id: string
  animal_id: string
  produto_id: string
  tipo: string
  natureza: string
  data: string
  quantidade: number | null
  valor_centavos: number | null
  observacoes: string | null
  evento_origem_id: string | null
}

export const COLUNAS_EVENTO =
  'id, loja_id, animal_id, produto_id, tipo, natureza, data, quantidade, valor_centavos, observacoes, evento_origem_id'

export function mapearEvento(linha: LinhaEvento): Evento {
  const evento: Evento = {
    id: linha.id,
    lojaId: linha.loja_id,
    animalId: linha.animal_id,
    produtoId: linha.produto_id,
    tipo: linha.tipo as TipoEvento,
    natureza: linha.natureza as NaturezaEvento,
    data: linha.data
  }
  if (linha.quantidade !== null) evento.quantidade = linha.quantidade
  if (linha.valor_centavos !== null) evento.valorCentavos = linha.valor_centavos
  if (linha.observacoes) evento.observacoes = linha.observacoes
  if (linha.evento_origem_id) evento.eventoOrigemId = linha.evento_origem_id
  return evento
}

// Ciclos ---------------------------------------------------------------------

export interface LinhaCiclo {
  id: string
  loja_id: string
  animal_id: string
  produto_id: string
  data_compra: string
  duracao_dias: number
  vencimento: string
  data_contato: string
  status: string
}

export const COLUNAS_CICLO =
  'id, loja_id, animal_id, produto_id, data_compra, duracao_dias, vencimento, data_contato, status'

/** Mapeia o ciclo calculando o progresso em relação à data informada. */
export function mapearCiclo(linha: LinhaCiclo, data: string): Ciclo {
  return {
    id: linha.id,
    lojaId: linha.loja_id,
    animalId: linha.animal_id,
    produtoId: linha.produto_id,
    dataCompra: linha.data_compra,
    duracaoDias: linha.duracao_dias,
    vencimento: linha.vencimento,
    dataContato: linha.data_contato,
    status: linha.status as StatusCiclo,
    progresso: calcularProgresso(linha.data_compra, linha.vencimento, data)
  }
}

// Contatos -------------------------------------------------------------------

export interface LinhaContato {
  id: string
  ciclo_id: string
  tutor_id: string
  animal_id: string
  produto_id: string
  data_contato: string
  resultado: string | null
  tentativa: number
  voltou_a_comprar: number
}

export const COLUNAS_CONTATO =
  'id, ciclo_id, tutor_id, animal_id, produto_id, data_contato, resultado, tentativa, voltou_a_comprar'

export function mapearContato(linha: LinhaContato): Contato {
  const contato: Contato = {
    id: linha.id,
    cicloId: linha.ciclo_id,
    tutorId: linha.tutor_id,
    animalId: linha.animal_id,
    produtoId: linha.produto_id,
    dataContato: linha.data_contato,
    tentativa: linha.tentativa,
    voltouAComprar: linha.voltou_a_comprar === 1
  }
  if (linha.resultado) contato.resultado = linha.resultado as ResultadoContato
  return contato
}

// Modelos de mensagem --------------------------------------------------------

export interface LinhaModelo {
  id: string
  loja_id: string
  nome: string
  canal: string
  corpo: string
  padrao: number
}

export const COLUNAS_MODELO = 'id, loja_id, nome, canal, corpo, padrao'

export function mapearModelo(linha: LinhaModelo): ModeloMensagem {
  return {
    id: linha.id,
    lojaId: linha.loja_id,
    nome: linha.nome,
    canal: linha.canal as CanalMensagem,
    corpo: linha.corpo,
    padrao: linha.padrao === 1
  }
}

// Assinaturas ----------------------------------------------------------------

export interface LinhaAssinatura {
  id: string
  loja_id: string
  status: string
  plano: string
  valor_centavos: number
  trial_ate: string | null
  proximo_vencimento: string | null
}

export const COLUNAS_ASSINATURA =
  'id, loja_id, status, plano, valor_centavos, trial_ate, proximo_vencimento'

export function mapearAssinatura(linha: LinhaAssinatura): Assinatura {
  const assinatura: Assinatura = {
    id: linha.id,
    status: linha.status as StatusAssinatura,
    plano: linha.plano as Plano,
    valorCentavos: linha.valor_centavos
  }
  if (linha.trial_ate) assinatura.trialAte = linha.trial_ate
  if (linha.proximo_vencimento) assinatura.proximoVencimento = linha.proximo_vencimento
  return assinatura
}
