<script setup lang="ts">
import { computed } from 'vue'

type Estado = 'em_dia' | 'chamar_hoje' | 'atrasado' | 'neutro'

const props = withDefaults(
  defineProps<{
    estado?: Estado
    texto?: string
  }>(),
  {
    estado: 'neutro'
  }
)

const textos: Record<Estado, string> = {
  em_dia: 'Em dia',
  chamar_hoje: 'Chamar hoje',
  atrasado: 'Atrasado',
  neutro: '—'
}

// Estado sempre com cor + texto; sobre coral, gema e menta o texto é tinta.
const variantes: Record<Estado, string> = {
  em_dia: 'bg-menta text-tinta',
  chamar_hoje: 'bg-gema text-tinta',
  atrasado: 'bg-coral text-tinta',
  neutro: 'bg-transparent text-tinta'
}

const rotulo = computed(() => props.texto ?? textos[props.estado])

const classes = computed(() => [
  'inline-flex items-center gap-1.5 rounded-pilula border-2 border-tinta px-2.5 py-1 font-texto text-xs font-bold',
  variantes[props.estado]
])
</script>

<template>
  <span :class="classes">{{ rotulo }}</span>
</template>
