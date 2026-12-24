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

const variantes: Record<Estado, string> = {
  em_dia: 'bg-verde text-nevoa',
  chamar_hoje: 'bg-lima text-tinta',
  atrasado: 'bg-telha text-nevoa',
  neutro: 'border border-tinta/30 text-tinta'
}

const rotulo = computed(() => props.texto ?? textos[props.estado])

const classes = computed(() => [
  'inline-flex items-center gap-1.5 rounded-pilula px-2.5 py-1 font-texto text-xs font-medium',
  variantes[props.estado]
])
</script>

<template>
  <span :class="classes">{{ rotulo }}</span>
</template>
