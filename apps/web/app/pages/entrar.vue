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

const formulario = reactive({ email: '', senha: '' })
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
    await entrar({ email: formulario.email.trim(), senha: formulario.senha })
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
    <header class="flex items-center gap-3">
      <span
        class="grid h-12 w-12 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-indigo shadow-solida"
      >
        <RostoAnimal especie="cachorro" class="h-8 w-8" />
      </span>
      <div>
        <h1 class="font-titulo text-2xl font-bold tracking-tight text-tinta">Entrar</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">Acesse o painel da sua loja.</p>
      </div>
    </header>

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

      <Botao tipo="submit" largura-total :carregando="enviando">Entrar</Botao>
    </form>

    <div class="flex flex-col gap-2 border-t-2 border-tinta pt-4 font-texto text-sm text-tinta/70">
      <NuxtLink
        to="/recuperar-senha"
        class="w-fit rounded-sm text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
      >
        Esqueci minha senha
      </NuxtLink>
      <p>
        Ainda não tem conta?
        <NuxtLink
          to="/cadastro"
          class="rounded-sm font-medium text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
        >
          Criar loja
        </NuxtLink>
      </p>
      <NuxtLink
        to="/bem-vindo"
        class="w-fit rounded-sm text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
      >
        Conheça o PetLembra
      </NuxtLink>
    </div>
  </div>
</template>
