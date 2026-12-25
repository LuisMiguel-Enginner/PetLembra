export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },

  // Direção visual "Plaquinha": fontes e idioma pt-BR.
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'PetLembra',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'O PetLembra avisa a loja quando chamar cada cliente de volta.'
        }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=Inter:wght@400;500;600&display=swap'
        }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {}
    }
  },

  runtimeConfig: {
    // Chamadas de servidor (SSR) precisam de uma URL absoluta para a API.
    // Em produção, sobrescreva com a variável NUXT_API_BASE.
    apiBase: 'http://localhost:8787/api/v1',
    public: {
      apiBase: '/api/v1',
      // Número (com DDI/DDD, só dígitos) para o botão de WhatsApp da landing.
      // Vazio esconde o botão; sobrescreva com NUXT_PUBLIC_WHATSAPP_CONTATO.
      whatsappContato: ''
    }
  },

  // Em desenvolvimento, o front chama /api/v1 e o Nuxt encaminha para o Worker local.
  nitro: {
    devProxy: {
      '/api/v1': {
        target: 'http://localhost:8787/api/v1',
        changeOrigin: true
      }
    }
  },

  typescript: { strict: true }
})
