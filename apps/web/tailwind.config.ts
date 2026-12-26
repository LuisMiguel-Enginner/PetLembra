import type { Config } from 'tailwindcss'

/**
 * Tokens da direção visual "Plaquinha".
 * verde/base e menu, lima/ação e anel, névoa/fundo, tinta/texto, telha/atraso.
 */
export default {
  content: ['./app/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        verde: '#14322b',
        lima: '#cfa760',
        nevoa: '#f7f5f0',
        tinta: '#171f1c',
        telha: '#a83c12',
        // Nomes usados por telas e componentes, na paleta da marca.
        giz: '#f7f5f0',
        indigo: '#14322b',
        gema: '#cfa760',
        coral: '#eaa48c',
        menta: '#bcd9c8'
      },
      fontFamily: {
        titulo: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        texto: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        pilula: '9999px',
        plaqueta: '0.75rem'
      },
      boxShadow: {
        plq: '0 1px 2px rgba(18, 38, 30, 0.08)'
      },
      keyframes: {
        balancar: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-6deg)' },
          '75%': { transform: 'rotate(6deg)' }
        }
      },
      animation: {
        balancar: 'balancar 0.5s ease-in-out 1'
      }
    }
  },
  plugins: []
} satisfies Config
