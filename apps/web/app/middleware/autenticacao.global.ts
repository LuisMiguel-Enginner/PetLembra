import { useSessao } from '~/composables/useSessao'

/** Rotas liberadas sem sessão: acesso e recuperação. */
const ROTAS_PUBLICAS = ['/entrar', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/convite']

/**
 * Protege as rotas internas: sem sessão, manda para /entrar guardando o destino.
 * Uma página também pode se declarar pública com `definePageMeta({ publica: true })`.
 * A sessão é confirmada no servidor (cookie HttpOnly) uma única vez por navegação.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const { carregada, carregar, estaLogado } = useSessao()
  const rotaPublica = to.meta.publica === true || ROTAS_PUBLICAS.includes(to.path)

  if (!carregada.value) await carregar()

  if (rotaPublica) {
    // Quem já está logado não precisa ver login nem cadastro.
    if ((to.path === '/entrar' || to.path === '/cadastro') && estaLogado.value) {
      return navigateTo('/')
    }
    return
  }

  if (!estaLogado.value) {
    return navigateTo({ path: '/entrar', query: { redirecionar: to.fullPath } })
  }
})
