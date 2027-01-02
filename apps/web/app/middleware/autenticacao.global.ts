import { useSessao } from '~/composables/useSessao'
import { useApi } from '~/composables/useApi'
import { useAssinaturaAcesso } from '~/composables/useAssinaturaAcesso'
import { ErroApi } from '~/lib/api/client'

/** Rotas liberadas sem sessão: landing, acesso e recuperação. */
const ROTAS_PUBLICAS = [
  '/bem-vindo',
  '/entrar',
  '/cadastro',
  '/recuperar-senha',
  '/redefinir-senha',
  '/convite',
  '/termos',
  '/privacidade',
  '/status'
]

/**
 * Protege as rotas internas: sem sessão, manda para /entrar guardando o destino.
 * Uma página também pode se declarar pública com `definePageMeta({ publica: true })`.
 * A sessão é confirmada no servidor (cookie HttpOnly) uma única vez por navegação.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const { carregada, carregar, estaLogado, ehAdmin, limpar, loja } = useSessao()
  const acessoAssinatura = useAssinaturaAcesso()
  const rotaPublica = to.meta.publica === true || ROTAS_PUBLICAS.includes(to.path)
  const rotaAdmin = to.path === '/admin' || to.path.startsWith('/admin/')

  const precisaChecarSessao = !rotaPublica || to.path === '/entrar' || to.path === '/cadastro'

  if (precisaChecarSessao && !carregada.value) await carregar()

  const autenticado = estaLogado.value || ehAdmin.value
  const destinoInicial = ehAdmin.value ? '/admin' : '/'

  if (rotaPublica) {
    // Quem já está logado não precisa ver login nem cadastro.
    if ((to.path === '/entrar' || to.path === '/cadastro') && autenticado) {
      return navigateTo(destinoInicial)
    }
    return
  }

  if (!autenticado) {
    return navigateTo({
      path: '/entrar',
      ...(to.fullPath === '/' ? {} : { query: { redirecionar: to.fullPath } })
    })
  }

  // O admin da plataforma vive só no painel; a loja nunca acessa o painel.
  if (ehAdmin.value && !rotaAdmin) return navigateTo('/admin')
  if (ehAdmin.value && to.path !== '/admin/seguranca') {
    const { ativo } = await useApi().obterStatusMfaAdmin()
    if (!ativo) return navigateTo('/admin/seguranca')
  }
  if (estaLogado.value && rotaAdmin) return navigateTo('/')

  if (estaLogado.value && !['/assinatura', '/configuracoes'].includes(to.path)) {
    const lojaId = loja.value?.id
    if (!lojaId) return navigateTo('/entrar')

    if (acessoAssinatura.precisaAtualizar(lojaId)) {
      try {
        acessoAssinatura.guardar(lojaId, await useApi().buscarAssinatura())
      } catch (erro) {
        if (erro instanceof ErroApi && erro.codigo === 'NAO_ENCONTRADO') {
          acessoAssinatura.guardar(lojaId, null)
        } else if (erro instanceof ErroApi && erro.codigo === 'NAO_AUTENTICADO') {
          limpar()
          return navigateTo({
            path: '/entrar',
            query: { redirecionar: to.fullPath }
          })
        } else {
          throw erro
        }
      }
    }

    const motivo = acessoAssinatura.motivoBloqueio(lojaId)
    if (motivo) return navigateTo(`/assinatura?motivo=${motivo}`)
  }
})
