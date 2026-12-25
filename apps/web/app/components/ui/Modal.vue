<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  aberto: boolean
  titulo: string
  descricao?: string
}>()

const emit = defineEmits<{
  (e: 'fechar'): void
}>()

const base = useId()
const tituloId = `${base}-titulo`
const descricaoId = `${base}-descricao`

const painel = ref<HTMLElement | null>(null)
let elementoAnterior: HTMLElement | null = null

function aoTeclar(evento: KeyboardEvent) {
  if (evento.key === 'Escape') {
    evento.stopPropagation()
    emit('fechar')
    return
  }

  if (evento.key === 'Tab' && painel.value) {
    const focaveis = painel.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )

    if (focaveis.length === 0) {
      evento.preventDefault()
      painel.value.focus()
      return
    }

    const primeiro = focaveis[0]
    const ultimo = focaveis[focaveis.length - 1]
    if (!primeiro || !ultimo) {
      evento.preventDefault()
      return
    }
    const ativo = document.activeElement

    if (evento.shiftKey && (ativo === primeiro || ativo === painel.value)) {
      evento.preventDefault()
      ultimo.focus()
    } else if (!evento.shiftKey && ativo === ultimo) {
      evento.preventDefault()
      primeiro.focus()
    }
  }
}

function aoClicarFundo() {
  emit('fechar')
}

/** `document` só existe no navegador; no SSR os efeitos de foco/listener são ignorados. */
function temDom(): boolean {
  return typeof document !== 'undefined'
}

function ativar() {
  if (!temDom()) return
  elementoAnterior = (document.activeElement as HTMLElement | null) ?? null
  document.addEventListener('keydown', aoTeclar)
  nextTick(() => {
    painel.value?.focus()
  })
}

function desativar() {
  if (!temDom()) return
  document.removeEventListener('keydown', aoTeclar)
  if (elementoAnterior && typeof elementoAnterior.focus === 'function') {
    elementoAnterior.focus()
  }
  elementoAnterior = null
}

watch(
  () => props.aberto,
  (valor) => {
    if (valor) ativar()
    else desativar()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (!temDom()) return
  document.removeEventListener('keydown', aoTeclar)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="aberto"
      class="fixed inset-0 z-50 flex items-end justify-center bg-tinta/50 p-4 sm:items-center"
      @click.self="aoClicarFundo"
    >
      <div
        ref="painel"
        v-bind="$attrs"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="tituloId"
        :aria-describedby="descricao ? descricaoId : undefined"
        tabindex="-1"
        class="w-full max-w-lg rounded-plaqueta border-2 border-tinta bg-giz p-5 focus:outline-none"
      >
        <h2 :id="tituloId" class="font-titulo text-lg font-semibold text-tinta">
          {{ titulo }}
        </h2>
        <p v-if="descricao" :id="descricaoId" class="mt-1 text-sm text-tinta/70">
          {{ descricao }}
        </p>

        <div class="mt-4">
          <slot />
        </div>

        <div v-if="$slots.acoes" class="mt-5 flex flex-wrap justify-end gap-2">
          <slot name="acoes" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
