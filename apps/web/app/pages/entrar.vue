<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useSessao } from '~/composables/useSessao'
import { camposDoErro, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'autenticacao', publica: true })

const { entrar } = useSessao()
const rota = useRoute()

const destino = computed(() => {
  const alvo = rota.query.redirecionar
  return typeof alvo === 'string' && alvo.startsWith('/') ? alvo : '/'
})

const formulario = reactive({ email: '', senha: '', codigoMfa: '' })
const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const enviando = ref(false)

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

async function enviar() {
  erroGeral.value = ''
  limparErros()
  enviando.value = true
  try {
    await entrar({
      email: formulario.email.trim(),
      senha: formulario.senha,
      ...(formulario.codigoMfa ? { codigoMfa: formulario.codigoMfa } : {})
    })
    await navigateTo(destino.value)
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível entrar.'
    }
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Entrar</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">Acesse o painel da sua loja.</p>
    </div>

    <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível entrar">
      {{ erroGeral }}
    </Aviso>

    <form class="flex flex-col gap-4" novalidate @submit.prevent="enviar">
      <Campo
        v-model="formulario.email"
        rotulo="E-mail"
        tipo="email"
        autocomplete="email"
        placeholder="voce@sualoja.com.br"
        obrigatorio
        :desabilitado="enviando"
        :erro="erros.email"
      />

      <Campo
        v-model="formulario.senha"
        rotulo="Senha"
        tipo="password"
        autocomplete="current-password"
        obrigatorio
        :desabilitado="enviando"
        :erro="erros.senha"
      />

      <Campo
        v-model="formulario.codigoMfa"
        rotulo="Código do autenticador (administrador)"
        autocomplete="one-time-code"
        inputmode="numeric"
        :desabilitado="enviando"
      />

      <Botao tipo="submit" largura-total :carregando="enviando">Entrar</Botao>
    </form>

    <div class="flex flex-col gap-2 font-texto text-sm text-tinta/70">
      <NuxtLink
        to="/recuperar-senha"
        class="w-fit rounded-sm text-verde underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
      >
        Esqueci minha senha
      </NuxtLink>
      <p>
        Ainda não tem conta?
        <NuxtLink
          to="/cadastro"
          class="rounded-sm font-medium text-verde underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
        >
          Criar loja
        </NuxtLink>
      </p>
      <NuxtLink
        to="/bem-vindo"
        class="w-fit rounded-sm text-verde underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
      >
        Conheça o PetLembra
      </NuxtLink>
    </div>
  </div>
</template>
