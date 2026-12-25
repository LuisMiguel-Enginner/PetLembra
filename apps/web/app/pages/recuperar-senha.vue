<script setup lang="ts">
import { reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { camposDoErro, criarClienteApi, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'autenticacao', publica: true })

const config = useRuntimeConfig()
const cliente = criarClienteApi((config.public as { apiBase: string }).apiBase)

const formulario = reactive({ email: '' })
const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const enviado = ref('')
const enviando = ref(false)

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

async function enviar() {
  erroGeral.value = ''
  enviado.value = ''
  limparErros()
  enviando.value = true
  try {
    const resposta = await cliente.recuperarSenha({ email: formulario.email.trim() })
    enviado.value = resposta.mensagem
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível enviar o pedido.'
    }
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="font-titulo text-2xl font-bold tracking-tight text-tinta">Recuperar senha</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Informe seu e-mail e enviaremos as instruções de recuperação.
      </p>
    </div>

    <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível concluir">
      {{ erroGeral }}
    </Aviso>

    <Aviso v-if="enviado" tipo="sucesso" titulo="Pedido registrado">
      {{ enviado }}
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

      <Botao tipo="submit" largura-total :carregando="enviando">Enviar instruções</Botao>
    </form>

    <p class="border-t-2 border-tinta pt-4 font-texto text-sm text-tinta/70">
      Lembrou a senha?
      <NuxtLink
        to="/entrar"
        class="rounded-sm font-medium text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
      >
        Entrar
      </NuxtLink>
    </p>
  </div>
</template>
