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

const variantes: Record<Variante, string> = {
  primario: 'bg-verde text-nevoa hover:bg-verde/90',
  secundario: 'bg-lima text-tinta hover:bg-lima/90',
  fantasma: 'border border-verde/40 bg-transparent text-verde hover:border-verde',
  perigo: 'bg-telha text-nevoa hover:bg-telha/90'
}

const bloqueado = computed(() => props.desabilitado || props.carregando)

const classes = computed(() => [
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pilula px-5 py-2 font-texto text-sm font-medium transition-colors',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde focus-visible:ring-offset-2 focus-visible:ring-offset-nevoa',
  variantes[props.variante],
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
