import {
  ESTADOS_PLAQUETA,
  PERFIS,
  PORTES,
  SEXOS_ANIMAL,
  STATUS_CICLO,
  STATUS_LOJA,
  TIPOS_PRODUTO,
  type Animal,
  type Ciclo,
  type ItemFila,
  type Loja,
  type Produto,
  type RelatorioResumo,
  type RespostaPaginada,
  type Tutor,
  type Usuario
} from '@petlembra/shared'

/**
 * Mocks tipados com os contratos de `@petlembra/shared`, usados enquanto a API
 * das telas de negócio ainda não existe (ver `useApi`). Todos os objetos devem
 * continuar válidos para os schemas Zod correspondentes.
 */

const ID_LOJA = 'a1b2c3d4-0001-4000-8000-000000000001'
const ID_USUARIO = 'a1b2c3d4-0002-4000-8000-000000000002'
const ID_TUTOR = 'b1b2c3d4-0003-4000-8000-000000000003'
const ID_TUTOR_2 = 'b1b2c3d4-0004-4000-8000-000000000004'
const ID_ANIMAL = 'c1b2c3d4-0005-4000-8000-000000000005'
const ID_PRODUTO = 'd1b2c3d4-0006-4000-8000-000000000006'
const ID_PRODUTO_2 = 'd1b2c3d4-0007-4000-8000-000000000007'
const ID_CICLO = 'e1b2c3d4-0008-4000-8000-000000000008'

export const MOCK_LOJA: Loja = {
  id: ID_LOJA,
  nome: 'Agropecuária Boa Companhia',
  cnpj: '12.345.678/0001-99',
  telefone: '+5511988887777',
  email: 'contato@boacompanhia.com.br',
  antecedenciaDias: 3,
  corBase: '#12382b',
  corAcao: '#c8f04b',
  status: STATUS_LOJA.ATIVA
}

export const MOCK_USUARIO: Usuario = {
  id: ID_USUARIO,
  lojaId: ID_LOJA,
  nome: 'Marina Alves',
  email: 'marina@boacompanhia.com.br',
  perfil: PERFIS.DONO,
  ativo: true,
  criadoEm: '2025-01-10T12:00:00.000Z'
}

export const MOCK_TUTOR: Tutor = {
  id: ID_TUTOR,
  lojaId: ID_LOJA,
  nome: 'Carlos Menezes',
  telefone: '+5511977776666',
  email: 'carlos.menezes@email.com',
  consentimento: true,
  consentimentoEm: '2025-02-01T09:30:00.000Z',
  ativo: true
}

export const MOCK_TUTOR_2: Tutor = {
  id: ID_TUTOR_2,
  lojaId: ID_LOJA,
  nome: 'Sandra Pires',
  telefone: '+5511966665555',
  consentimento: false,
  ativo: true
}

export const MOCK_ANIMAL: Animal = {
  id: ID_ANIMAL,
  lojaId: ID_LOJA,
  tutorId: ID_TUTOR,
  nome: 'Thor',
  especie: 'cão',
  raca: 'Labrador',
  porte: PORTES.GRANDE,
  nascimento: '2021-06-15',
  sexo: SEXOS_ANIMAL.MACHO
}

export const MOCK_PRODUTO: Produto = {
  id: ID_PRODUTO,
  lojaId: ID_LOJA,
  nome: 'Ração Premium 15kg',
  tipo: TIPOS_PRODUTO.RACAO,
  duracaoDias: 45,
  ativo: true
}

export const MOCK_PRODUTO_2: Produto = {
  id: ID_PRODUTO_2,
  lojaId: ID_LOJA,
  nome: 'Antipulgas 10kg a 20kg',
  tipo: TIPOS_PRODUTO.PADRAO,
  duracaoDias: 90,
  ativo: true
}

export const MOCK_CICLO: Ciclo = {
  id: ID_CICLO,
  lojaId: ID_LOJA,
  animalId: ID_ANIMAL,
  produtoId: ID_PRODUTO,
  dataCompra: '2026-01-05',
  duracaoDias: 45,
  vencimento: '2026-02-19',
  dataContato: '2026-02-16',
  status: STATUS_CICLO.ABERTO,
  progresso: 0.92
}

export const MOCK_ITEM_FILA: ItemFila = {
  ciclo: MOCK_CICLO,
  animal: MOCK_ANIMAL,
  tutor: MOCK_TUTOR,
  produto: MOCK_PRODUTO,
  estadoPlaqueta: ESTADOS_PLAQUETA.CHAMAR_HOJE,
  dataContato: '2026-02-16'
}

export const MOCK_FILA: ItemFila[] = [MOCK_ITEM_FILA]

export const MOCK_TUTORES: RespostaPaginada<Tutor> = {
  itens: [MOCK_TUTOR, MOCK_TUTOR_2],
  total: 2,
  pagina: 1,
  porPagina: 20,
  totalPaginas: 1
}

export const MOCK_PRODUTOS: RespostaPaginada<Produto> = {
  itens: [MOCK_PRODUTO, MOCK_PRODUTO_2],
  total: 2,
  pagina: 1,
  porPagina: 20,
  totalPaginas: 1
}

export const MOCK_RESUMO_RELATORIO: RelatorioResumo = {
  avisados: 128,
  voltaram: 43,
  taxa: 0.336,
  periodo: { de: '2026-01-01', ate: '2026-01-31' }
}
