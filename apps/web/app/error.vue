<script setup lang="ts">
import { computed } from 'vue'
import type { NuxtError } from '#app'
import Botao from '~/components/ui/Botao.vue'
import RostoAnimal from '~/components/RostoAnimal.vue'

const props = defineProps<{ error: NuxtError }>()

const ehNaoEncontrado = computed(() => props.error?.statusCode === 404)

const titulo = computed(() => (ehNaoEncontrado.value ? 'Página não encontrada' : 'Algo deu errado'))

const descricao = computed(() =>
  ehNaoEncontrado.value
    ? 'O endereço que você abriu não existe ou foi movido. Confira o link ou volte para a tela Hoje.'
    : 'Não conseguimos abrir esta tela agora. Tente de novo em instantes ou volte para o início.'
)

function voltar() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="flex min-h-dvh flex-col items-center justify-center bg-giz p-6 text-tinta">
    <!-- Bloco de cor cheia com o bicho desenhado, o código e o que fazer. -->
    <div
      class="flex w-full max-w-md flex-col items-center gap-3 rounded-plaqueta border-2 border-tinta p-6 text-center"
      :class="ehNaoEncontrado ? 'bg-gema text-tinta' : 'bg-coral text-nevoa'"
    >
      <span
        class="flex h-24 w-24 items-center justify-center rounded-pilula border-2 border-tinta bg-giz [&>svg]:h-16 [&>svg]:w-16"
        aria-hidden="true"
      >
        <RostoAnimal
          :especie="ehNaoEncontrado ? 'gato' : 'cachorro'"
          cor="#14322b"
          detalhe="#cfa760"
        />
      </span>

      <p class="font-titulo text-5xl font-bold leading-none">{{ error?.statusCode ?? 500 }}</p>
      <h1 class="font-titulo text-2xl font-bold">{{ titulo }}</h1>
      <p class="max-w-sm font-texto text-sm opacity-80">{{ descricao }}</p>

      <Botao class="mt-2" @click="voltar">Voltar para o início</Botao>
    </div>
  </div>
</template>
