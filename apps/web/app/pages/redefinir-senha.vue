<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { camposDoErro, criarClienteApi, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'autenticacao', publica: true })

const config = useRuntimeConfig()
const cliente = criarClienteApi((config.public as { apiBase: string }).apiBase)
const rota = useRoute()

const token = computed(() => (typeof rota.query.token === 'string' ? rota.query.token : ''))

const formulario = reactive({ novaSenha: '', confirmacao: '' })
const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const concluido = ref(false)
const enviando = ref(false)

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

async function enviar() {
  erroGeral.value = ''
  limparErros()

  if (formulario.novaSenha !== formulario.confirmacao) {
    erros.confirmacao = 'As senhas não são iguais.'
    return
  }

  enviando.value = true
  try {
    await cliente.redefinirSenha({ token: token.value, novaSenha: formulario.novaSenha })
    concluido.value = true
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value =
        erro instanceof ErroApi ? erro.message : 'Não foi possível redefinir a senha.'
    }
  } finally {
    enviando.value = false
  }
}

function irParaLogin() {
  return navigateTo('/entrar')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="font-titulo text-2xl font-bold tracking-tight text-tinta">Definir nova senha</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">Escolha uma nova senha para a sua conta.</p>
    </div>

    <Aviso v-if="!token" tipo="erro" titulo="Link inválido">
      O link de redefinição está incompleto. Peça um novo e-mail de recuperação.
    </Aviso>

    <template v-else-if="concluido">
      <Aviso tipo="sucesso" titulo="Senha redefinida">Sua senha foi alterada com sucesso.</Aviso>
      <Botao largura-total @click="irParaLogin">Ir para o login</Botao>
    </template>

    <template v-else>
      <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível redefinir">
        {{ erroGeral }}
      </Aviso>

      <form class="flex flex-col gap-4" novalidate @submit.prevent="enviar">
        <Campo
          v-model="formulario.novaSenha"
          rotulo="Nova senha"
          tipo="password"
          autocomplete="new-password"
          ajuda="Use ao menos 8 caracteres."
          obrigatorio
          :desabilitado="enviando"
          :erro="erros.novaSenha"
        />

        <Campo
          v-model="formulario.confirmacao"
          rotulo="Confirme a nova senha"
          tipo="password"
          autocomplete="new-password"
          obrigatorio
          :desabilitado="enviando"
          :erro="erros.confirmacao"
        />

        <Botao tipo="submit" largura-total :carregando="enviando">Salvar nova senha</Botao>
      </form>
    </template>
  </div>
</template>
