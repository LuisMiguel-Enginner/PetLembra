<script setup lang="ts">
import { computed } from 'vue'

type Tipo = 'info' | 'sucesso' | 'atencao' | 'erro'

const props = withDefaults(
  defineProps<{
    tipo?: Tipo
    titulo?: string
  }>(),
  {
    tipo: 'info'
  }
)

// Blocos de cor cheia com borda de 2px em tinta; sem sombra (só botões e medalhas).
const variantes: Record<Tipo, string> = {
  info: 'border-tinta bg-giz text-tinta',
  sucesso: 'border-tinta bg-menta text-tinta',
  atencao: 'border-tinta bg-gema text-tinta',
  erro: 'border-tinta bg-coral text-tinta'
}

const papel = computed(() =>
  props.tipo === 'atencao' || props.tipo === 'erro' ? 'alert' : 'status'
)
</script>

<template>
  <div
    :role="papel"
    class="flex items-start gap-3 rounded-plaqueta border-2 p-3 font-texto text-sm font-medium"
    :class="variantes[tipo]"
  >
    <svg
      class="mt-0.5 h-5 w-5 shrink-0"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <template v-if="tipo === 'info'">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 9v4.5" />
        <path d="M10 6.4h.01" />
      </template>
      <template v-else-if="tipo === 'sucesso'">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M6.5 10.2 9 12.7l4.5-5" />
      </template>
      <template v-else-if="tipo === 'atencao'">
        <path d="M10 3.5 17.5 16.5h-15z" />
        <path d="M10 8.5V12" />
        <path d="M10 14h.01" />
      </template>
      <template v-else>
        <circle cx="10" cy="10" r="7.5" />
        <path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6" />
      </template>
    </svg>

    <div class="min-w-0 flex-1">
      <p v-if="titulo" class="font-titulo font-semibold">{{ titulo }}</p>
      <div :class="titulo ? 'mt-0.5' : ''">
        <slot />
      </div>
    </div>
  </div>
</template>
