/**
 * Navegação compartilhada entre o menu lateral (computador) e a barra inferior (celular).
 * Rotas planejadas do produto; as telas de negócio chegam nas próximas ondas.
 */
export interface ItemNavegacao {
  /** Texto exibido no menu, do ponto de vista do atendente. */
  rotulo: string
  /** Rota interna para a qual o item aponta. */
  caminho: string
  /** Contornos SVG (viewBox 0 0 24 24) desenhados com `currentColor`. */
  icone: string[]
}

export const ITENS_NAVEGACAO: ItemNavegacao[] = [
  {
    rotulo: 'Hoje',
    caminho: '/',
    icone: [
      'M5.5 4A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 18.5 4z',
      'M4 9h16',
      'M8 2.5V5',
      'M16 2.5V5',
      'M12 13.5h.01'
    ]
  },
  {
    rotulo: 'Tutores',
    caminho: '/tutores',
    icone: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20c0-3.6 3.3-6 7.5-6s7.5 2.4 7.5 6']
  },
  {
    rotulo: 'Produtos',
    caminho: '/produtos',
    icone: ['M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z', 'M3.5 7.5 12 12l8.5-4.5', 'M12 12v9']
  },
  {
    rotulo: 'Relatórios',
    caminho: '/relatorios',
    icone: ['M4 20h16', 'M7 20v-6', 'M12 20v-10', 'M17 20v-3']
  },
  {
    rotulo: 'Configurações',
    caminho: '/configuracoes',
    icone: [
      'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
    ]
  },
  {
    rotulo: 'Assinatura',
    caminho: '/assinatura',
    icone: [
      'M3.5 6.5A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z',
      'M3.5 10h17',
      'M6.5 14.5h3'
    ]
  }
]

/** A barra inferior do celular mostra apenas os quatro itens principais. */
export const ITENS_BARRA_INFERIOR: ItemNavegacao[] = ITENS_NAVEGACAO.slice(0, 4)

/** Ação central destacada da navegação: abre o fluxo de registrar compra. */
export interface AcaoNavegacao {
  rotulo: string
  /** Contorno SVG (viewBox 0 0 24 24) desenhado com `currentColor`. */
  icone: string[]
}

export const ACAO_REGISTRAR_COMPRA: AcaoNavegacao = {
  rotulo: 'Registrar compra',
  icone: ['M12 5v14', 'M5 12h14']
}

/** Indica se um item deve aparecer como ativo para o caminho atual. */
export function ehItemAtivo(caminhoAtual: string, caminhoItem: string): boolean {
  if (caminhoItem === '/') return caminhoAtual === '/'
  return caminhoAtual === caminhoItem || caminhoAtual.startsWith(`${caminhoItem}/`)
}
