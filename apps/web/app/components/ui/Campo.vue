<script setup lang="ts">
import { computed, ref, useId } from 'vue'

type Inputmode = 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    rotulo: string
    tipo?: string
    erro?: string
    ajuda?: string
    id?: string
    obrigatorio?: boolean
    placeholder?: string
    autocomplete?: string
    desabilitado?: boolean
    inputmode?: Inputmode
  }>(),
  {
    modelValue: '',
    tipo: 'text',
    obrigatorio: false,
    desabilitado: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', valor: string): void
}>()

const gerado = useId()
const campoId = computed(() => props.id ?? `campo-${gerado}`)
const ajudaId = computed(() => `${campoId.value}-ajuda`)
const erroId = computed(() => `${campoId.value}-erro`)

const descritoPor = computed(() => {
  const ids: string[] = []
  if (props.ajuda) ids.push(ajudaId.value)
  if (props.erro) ids.push(erroId.value)
  return ids.length ? ids.join(' ') : undefined
})

function aoDigitar(evento: Event) {
  emit('update:modelValue', (evento.target as HTMLInputElement).value)
}

const visivel = ref(false)
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="campoId" class="font-texto text-sm font-medium text-tinta">
      {{ rotulo }}
      <span v-if="obrigatorio" class="text-telha" aria-hidden="true">*</span>
    </label>

    <input
      :id="campoId"
      :type="tipo === 'password' && visivel ? 'text' : tipo"
      :value="modelValue"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      :disabled="desabilitado"
      :inputmode="inputmode"
      :required="obrigatorio"
      :aria-invalid="erro ? 'true' : undefined"
      :aria-describedby="descritoPor"
      class="min-h-[48px] w-full rounded-lg border bg-white px-3 py-2 font-texto text-tinta placeholder:text-tinta/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde disabled:cursor-not-allowed disabled:opacity-60"
      :class="erro ? 'border-telha' : 'border-tinta/20'"
      @input="aoDigitar"
    />

    <button
      v-if="tipo === 'password'"
      type="button"
      class="min-h-[44px] w-fit self-end text-sm font-medium text-verde"
      :aria-pressed="visivel"
      @click="visivel = !visivel"
    >
      {{ visivel ? 'Ocultar senha' : 'Mostrar senha' }}
    </button>

    <p v-if="ajuda" :id="ajudaId" class="text-sm text-tinta/60">
      {{ ajuda }}
    </p>

    <p v-if="erro" :id="erroId" class="text-sm text-telha">
      {{ erro }}
    </p>

    <slot name="dica" />
  </div>
</template>
