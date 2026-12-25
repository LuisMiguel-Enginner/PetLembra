<script setup lang="ts">
import { computed } from 'vue'
import RostoAnimal from '~/components/RostoAnimal.vue'

/**
 * Estado de tela (vazio, carregando ou erro) com o bicho desenhado.
 *
 * Segue a direção "Varal de coleiras": bloco de cor cheia com borda de 2px em
 * tinta, o rosto do animal dentro de uma medalha circular e um texto curto que
 * diz o que a pessoa pode fazer. Estado nunca é só cor: sempre tem texto.
 */
type Tom = 'vazio' | 'carregando' | 'erro'

const props = withDefaults(
  defineProps<{
    /** Espécie do bicho desenhado; cai na pata quando não é reconhecida. */
    especie?: string
    titulo?: string
    tom?: Tom
  }>(),
  {
    especie: 'outro',
    tom: 'vazio'
  }
)

const fundo: Record<Tom, string> = {
  vazio: 'bg-gema',
  carregando: 'bg-giz',
  erro: 'bg-coral'
}

const circulo: Record<Tom, string> = {
  vazio: 'bg-giz',
  carregando: 'bg-indigo',
  erro: 'bg-giz'
}

const carregando = computed(() => props.tom === 'carregando')
const corRosto = computed(() => (carregando.value ? '#f7f5f0' : '#14322b'))
const corDetalhe = computed(() => (carregando.value ? '#14322b' : '#f7f5f0'))
</script>

<template>
  <div
    role="status"
    class="flex items-center gap-3 rounded-plaqueta border-2 border-tinta p-5"
    :class="[
      carregando ? 'justify-center bg-giz text-tinta' : `${fundo[tom]} flex-col text-center`,
      tom === 'erro' && !carregando ? 'text-nevoa' : 'text-tinta'
    ]"
  >
    <span
      class="flex shrink-0 items-center justify-center rounded-pilula border-2 border-tinta"
      :class="[circulo[tom], carregando ? 'h-10 w-10 [&>svg]:h-6 [&>svg]:w-6' : 'h-20 w-20 [&>svg]:h-12 [&>svg]:w-12']"
      aria-hidden="true"
    >
      <RostoAnimal :especie="especie" :cor="corRosto" :detalhe="corDetalhe" />
    </span>

    <div :class="carregando ? 'min-w-0' : 'flex flex-col items-center gap-1'">
      <p v-if="titulo" class="font-titulo text-lg font-bold">{{ titulo }}</p>
      <p v-if="$slots.default" class="max-w-md font-texto text-sm opacity-80">
        <slot />
      </p>
      <div v-if="$slots.acao" class="mt-2">
        <slot name="acao" />
      </div>
    </div>
  </div>
</template>
