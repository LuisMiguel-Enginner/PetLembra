<script setup lang="ts">
import { computed } from 'vue'
import type { NuxtError } from '#app'
import Botao from '~/components/ui/Botao.vue'

const props = defineProps<{ error: NuxtError }>()

const ehNaoEncontrado = computed(() => props.error?.statusCode === 404)

const titulo = computed(() => (ehNaoEncontrado.value ? 'Página não encontrada' : 'Algo deu errado'))

const descricao = computed(() =>
  ehNaoEncontrado.value
    ? 'O endereço que você abriu não existe ou foi movido.'
    : 'Não conseguimos abrir esta tela agora. Tente novamente em instantes.'
)

function voltar() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div
    class="flex min-h-dvh flex-col items-center justify-center bg-nevoa p-6 text-center text-tinta"
  >
    <p class="font-titulo text-5xl font-bold text-verde">{{ error?.statusCode ?? 500 }}</p>
    <h1 class="mt-2 font-titulo text-2xl font-semibold">{{ titulo }}</h1>
    <p class="mt-2 max-w-sm font-texto text-sm text-tinta/70">{{ descricao }}</p>
    <Botao class="mt-6" @click="voltar">Voltar para o início</Botao>
  </div>
</template>
