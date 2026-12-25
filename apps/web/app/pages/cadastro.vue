<script setup lang="ts">
import { reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useSessao } from '~/composables/useSessao'
import { camposDoErro, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'autenticacao', publica: true })

const { cadastrar } = useSessao()

const formulario = reactive({ nomeLoja: '', nome: '', email: '', senha: '' })
const consentimento = ref(false)
const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const enviando = ref(false)

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

async function enviar() {
  erroGeral.value = ''
  limparErros()

  if (!consentimento.value) {
    erros._ = 'É preciso aceitar a Política de Privacidade para criar a loja.'
    return
  }

  enviando.value = true
  try {
    await cadastrar({
      nomeLoja: formulario.nomeLoja.trim(),
      nome: formulario.nome.trim(),
      email: formulario.email.trim(),
      senha: formulario.senha
    })
    await navigateTo('/primeiro-acesso')
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível criar a loja.'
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
        <RostoAnimal especie="gato" class="h-8 w-8" />
      </span>
      <div>
        <h1 class="font-titulo text-2xl font-bold tracking-tight text-tinta">Criar loja</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">
          Comece a lembrar seus clientes de voltar a comprar.
        </p>
      </div>
    </header>

    <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível criar a loja">
      {{ erroGeral }}
    </Aviso>

    <form class="flex flex-col gap-4" novalidate @submit.prevent="enviar">
      <Campo
        v-model="formulario.nomeLoja"
        rotulo="Nome da loja"
        autocomplete="organization"
        placeholder="Agropecuária Boa Companhia"
        obrigatorio
        :desabilitado="enviando"
        :erro="erros.nomeLoja"
      />

      <Campo
        v-model="formulario.nome"
        rotulo="Seu nome"
        autocomplete="name"
        placeholder="Marina Alves"
        obrigatorio
        :desabilitado="enviando"
        :erro="erros.nome"
      />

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
        autocomplete="new-password"
        ajuda="Use ao menos 8 caracteres."
        obrigatorio
        :desabilitado="enviando"
        :erro="erros.senha"
      />

      <div class="flex flex-col gap-1.5">
        <label class="flex min-h-[44px] cursor-pointer items-start gap-2 font-texto text-sm text-tinta">
          <input
            v-model="consentimento"
            type="checkbox"
            :disabled="enviando"
            class="mt-1 h-5 w-5 shrink-0 rounded border-2 border-tinta text-indigo accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-giz disabled:cursor-not-allowed disabled:opacity-60"
          />
          <span>
            Concordo em guardar os dados de contato dos clientes com a finalidade de avisar sobre a
            recompra, conforme a LGPD.
          </span>
        </label>
        <p v-if="erros._" class="text-sm font-semibold text-coral">{{ erros._ }}</p>
      </div>

      <Botao tipo="submit" largura-total :carregando="enviando">Criar loja</Botao>
    </form>

    <p class="border-t-2 border-tinta pt-4 font-texto text-sm text-tinta/70">
      Já tem conta?
      <NuxtLink
        to="/entrar"
        class="rounded-sm font-medium text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
      >
        Entrar
      </NuxtLink>
    </p>
  </div>
</template>
