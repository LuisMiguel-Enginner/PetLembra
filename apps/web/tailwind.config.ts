import type { Config } from 'tailwindcss'

/**
 * Tokens da direção visual "Varal de coleiras".
 *
 * Paleta: tinta `#1d1442` (texto), índigo `#3d2fd1` (marca e menu), coral
 * `#ff6044` (atrasado), gema `#ffc233` (chamar hoje), menta `#2fd4a0` (em dia e
 * sucesso) e giz `#f7f6fd` (fundo). Sobre coral, gema e menta o texto é sempre
 * tinta. A loja pode trocar `corBase`/`corAcao`; o padrão passa a ser índigo e
 * gema (aplicado em runtime, não via Tailwind).
 */
export default {
  content: ['./app/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        tinta: '#1d1442',
        indigo: '#3d2fd1',
        coral: '#ff6044',
        gema: '#ffc233',
        menta: '#2fd4a0',
        giz: '#f7f6fd',
        // Nomes legados, remapeados para a nova paleta enquanto as telas migram.
        verde: '#3d2fd1',
        lima: '#ffc233',
        nevoa: '#f7f6fd',
        telha: '#ff6044'
      },
      fontFamily: {
        titulo: ['Fredoka', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        texto: ['"Nunito Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        pilula: '9999px',
        plaqueta: '1.25rem'
      },
      borderWidth: {
        // Borda de 2px em tinta, a base dos blocos de cor cheia.
        '2': '2px'
      },
      boxShadow: {
        // Sombra sólida deslocada, usada só em botões e medalhas.
        solida: '4px 4px 0 0 #1d1442',
        'solida-sm': '2px 2px 0 0 #1d1442',
        // Sombra suave remanescente (telas ainda não migradas).
        plq: '0 1px 2px rgba(29, 20, 66, 0.08)'
      },
      keyframes: {
        balancar: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-7deg)' },
          '75%': { transform: 'rotate(7deg)' }
        },
        girar: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' }
        }
      },
      animation: {
        balancar: 'balancar 0.6s ease-in-out infinite',
        girar: 'girar 0.7s ease-out 1'
      }
    }
  },
  plugins: []
} satisfies Config
