<script setup lang="ts">
import { computed } from 'vue'

type Variante = 'primario' | 'secundario' | 'fantasma' | 'perigo'

const props = withDefaults(
  defineProps<{
    variante?: Variante
    tipo?: 'button' | 'submit' | 'reset'
    larguraTotal?: boolean
    desabilitado?: boolean
    carregando?: boolean
  }>(),
  {
    variante: 'primario',
    tipo: 'button',
    larguraTotal: false,
    desabilitado: false,
    carregando: false
  }
)

// Blocos de cor cheia com borda de 2px em tinta; o relevo é a sombra sólida.
const variantes: Record<Variante, string> = {
  primario: 'bg-indigo text-giz hover:brightness-110 shadow-solida',
  secundario: 'bg-gema text-tinta hover:brightness-95 shadow-solida',
  perigo: 'bg-coral text-tinta hover:brightness-95 shadow-solida',
  fantasma: 'bg-transparent text-tinta hover:bg-tinta/5'
}

const bloqueado = computed(() => props.desabilitado || props.carregando)

const classes = computed(() => [
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pilula border-2 border-tinta px-5 py-2',
  'font-texto text-sm font-semibold transition-[transform,box-shadow,background-color,filter]',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 focus-visible:ring-offset-giz',
  variantes[props.variante],
  props.variante !== 'fantasma' && !bloqueado.value
    ? 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-solida-sm'
    : '',
  props.larguraTotal ? 'w-full' : '',
  bloqueado.value ? 'cursor-not-allowed opacity-60' : ''
])
</script>

<template>
  <button :type="tipo" :class="classes" :disabled="bloqueado" :aria-busy="carregando || undefined">
    <template v-if="carregando">
      <slot name="carregando">Enviando…</slot>
    </template>
    <template v-else>
      <slot />
    </template>
  </button>
</template>
