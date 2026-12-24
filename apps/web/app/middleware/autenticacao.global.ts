import { useSessao } from '~/composables/useSessao'

/** Rotas liberadas sem sessão: acesso e landing pública. */
const ROTAS_PUBLICAS = ['/entrar']

/**
 * Protege as rotas internas: sem sessão, manda para /entrar guardando o destino.
 * Uma página também pode se declarar pública com `definePageMeta({ publica: true })`.
 */
export default defineNuxtRouteMiddleware((to) => {
  const rotaPublica = to.meta.publica === true || ROTAS_PUBLICAS.includes(to.path)

  if (rotaPublica) return

  const { estaLogado } = useSessao()
  if (!estaLogado.value) {
    return navigateTo({ path: '/entrar', query: { redirecionar: to.fullPath } })
  }
})
