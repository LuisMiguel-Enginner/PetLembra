<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import { ErroApi } from '~/lib/api/client'
import { useApi } from '~/composables/useApi'

definePageMeta({ layout: 'admin' })

const api = useApi()
const carregando = ref(true)
const ativo = ref(false)
const segredo = ref('')
const uri = ref('')
const codigo = ref('')
const erro = ref('')
const mensagem = ref('')
const processando = ref(false)

async function carregar() {
  carregando.value = true
  try {
    ativo.value = (await api.obterStatusMfaAdmin()).ativo
  } catch (falha) {
    erro.value = falha instanceof Error ? falha.message : 'Não foi possível consultar o MFA.'
  } finally {
    carregando.value = false
  }
}

async function iniciar() {
  erro.value = ''
  processando.value = true
  try {
    const resposta = await api.iniciarMfaAdmin()
    segredo.value = resposta.segredo
    uri.value = resposta.uri
  } catch (falha) {
    erro.value = falha instanceof ErroApi ? falha.message : 'Não foi possível iniciar o MFA.'
  } finally {
    processando.value = false
  }
}

async function confirmar() {
  erro.value = ''
  mensagem.value = ''
  processando.value = true
  try {
    await api.confirmarMfaAdmin(codigo.value)
    mensagem.value = 'MFA ativado. A partir do próximo login, o código será obrigatório.'
    segredo.value = ''
    uri.value = ''
    codigo.value = ''
    await carregar()
  } catch (falha) {
    erro.value = falha instanceof ErroApi ? falha.message : 'Não foi possível confirmar o MFA.'
  } finally {
    processando.value = false
  }
}

onMounted(carregar)
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-5">
    <header>
      <h1 class="font-titulo text-3xl font-bold">Segurança do administrador</h1>
      <p class="mt-1 text-sm text-tinta/70">A autenticação em dois fatores é obrigatória para acessar o painel.</p>
    </header>

    <EstadoBicho v-if="carregando" tom="carregando" titulo="Verificando a segurança…" />
    <Aviso v-if="erro" tipo="erro">{{ erro }}</Aviso>
    <Aviso v-if="mensagem" tipo="sucesso">{{ mensagem }}</Aviso>

    <section v-if="!carregando" class="rounded-plaqueta border-2 border-tinta bg-giz p-5">
      <template v-if="ativo">
        <h2 class="font-titulo text-xl font-semibold">Autenticação de dois fatores ativa</h2>
        <p class="mt-2 text-sm">Seu próximo login exigirá a senha e o código temporário do aplicativo autenticador.</p>
        <NuxtLink to="/admin" class="mt-4 inline-flex min-h-[44px] items-center font-medium text-verde">Voltar ao painel</NuxtLink>
      </template>
      <template v-else-if="!segredo">
        <h2 class="font-titulo text-xl font-semibold">Configurar aplicativo autenticador</h2>
        <p class="mt-2 text-sm">Use um autenticador TOTP (por exemplo, o aplicativo que você já utiliza) para ler a chave de configuração.</p>
        <Botao class="mt-4" :carregando="processando" @click="iniciar">Gerar chave de configuração</Botao>
      </template>
      <template v-else>
        <h2 class="font-titulo text-xl font-semibold">Adicione a conta ao autenticador</h2>
        <p class="mt-2 text-sm">Cadastre esta chave no aplicativo e confirme o código atual. Guarde a chave em local seguro.</p>
        <p class="mt-4 break-all rounded-lg bg-nevoa p-3 font-mono text-sm" aria-label="Chave TOTP">{{ segredo }}</p>
        <details class="mt-2 text-sm">
          <summary class="cursor-pointer">URI de configuração manual</summary>
          <p class="mt-2 break-all">{{ uri }}</p>
        </details>
        <form class="mt-4 flex flex-col gap-3" @submit.prevent="confirmar">
          <Campo v-model="codigo" rotulo="Código de 6 dígitos" autocomplete="one-time-code" inputmode="numeric" />
          <Botao :carregando="processando" :desabilitado="codigo.length !== 6">Ativar segundo fator</Botao>
        </form>
      </template>
    </section>

    <section v-if="ativo" class="rounded-plaqueta border-2 border-tinta bg-giz p-5">
      <h2 class="font-titulo text-xl font-semibold">Sessões ativas</h2>
      <p class="mt-2 text-sm">Revogue sessões desconhecidas pelo painel de segurança ao lado de cada sessão.</p>
      <NuxtLink to="/admin/sessoes" class="mt-3 inline-flex min-h-[44px] items-center font-medium text-verde">Gerenciar sessões</NuxtLink>
    </section>
  </div>
</template>
