<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import RostoAnimal from '~/components/RostoAnimal.vue'

type Estado = 'em_dia' | 'chamar_hoje' | 'atrasado'
type Tamanho = 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    nome: string
    estado?: Estado
    progresso?: number
    produto?: string
    dataContato?: string
    tamanho?: Tamanho
    animar?: boolean
    especie?: string
    corBase?: string
    corAcao?: string
  }>(),
  {
    estado: 'em_dia',
    progresso: 0,
    tamanho: 'md',
    animar: false,
    especie: '',
    corBase: '#14322b',
    corAcao: '#cfa760'
  }
)

const CENTRO_X = 100
const CENTRO_Y = 150
const RAIO_ANEL = 68
const ESPESSURA_ANEL = 8
const CIRCUNFERENCIA = 2 * Math.PI * RAIO_ANEL

const progressoNormalizado = computed(() => {
  const valor = Number(props.progresso)
  if (!Number.isFinite(valor)) return 0
  return Math.min(1, Math.max(0, valor))
})

const deslocamentoAnel = computed(() => CIRCUNFERENCIA * (1 - progressoNormalizado.value))
const offsetAnel = ref(deslocamentoAnel.value)

watch(deslocamentoAnel, (valor) => {
  offsetAnel.value = valor
})

const rotuloEstado = computed(() => {
  switch (props.estado) {
    case 'chamar_hoje':
      return 'Chamar hoje'
    case 'atrasado':
      return 'Atrasado'
    default:
      return 'Em dia'
  }
})

const corAnel = computed(() => (props.estado === 'atrasado' ? '#a83c12' : props.corAcao))
const classeEstado = computed(() =>
  props.estado === 'atrasado' ? 'bg-telha text-nevoa' : 'bg-lima text-tinta'
)

const classeTamanho = computed(() => {
  switch (props.tamanho) {
    case 'sm':
      return 'w-32'
    case 'lg':
      return 'w-60'
    default:
      return 'w-44'
  }
})

function prefereMovimentoReduzido(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const reduzMovimento = ref(prefereMovimentoReduzido())
const balancando = ref(false)
let temporizador: ReturnType<typeof setTimeout> | undefined

async function reiniciarAnel() {
  offsetAnel.value = CIRCUNFERENCIA
  await nextTick()
  offsetAnel.value = deslocamentoAnel.value
}

watch(
  () => props.animar,
  (novo, anterior) => {
    if (!novo || anterior) return
    void reiniciarAnel()
    if (prefereMovimentoReduzido()) return

    balancando.value = true
    if (temporizador) clearTimeout(temporizador)
    temporizador = setTimeout(() => {
      balancando.value = false
    }, 600)
  }
)

onUnmounted(() => {
  if (temporizador) clearTimeout(temporizador)
})

const estiloAnel = computed(() => ({
  transition: reduzMovimento.value ? 'none' : 'stroke-dashoffset 0.5s ease-out'
}))
</script>

<template>
  <figure
    class="inline-flex max-w-full flex-col items-center"
    :class="classeTamanho"
    :data-progresso="progressoNormalizado"
  >
    <svg
      class="h-auto w-full origin-center"
      :class="{ 'animate-balancar': balancando }"
      viewBox="0 0 200 240"
      role="img"
      :aria-label="`${nome}${produto ? `, ${produto}` : ''} — ${rotuloEstado}`"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="100" cy="32" r="14" fill="none" :stroke="corAcao" stroke-width="7" />
      <circle cx="100" cy="62" r="7" fill="none" :stroke="corAcao" stroke-width="5" />
      <circle :cx="CENTRO_X" :cy="CENTRO_Y" r="78" :fill="corBase" />
      <circle
        :cx="CENTRO_X"
        :cy="CENTRO_Y"
        r="71"
        fill="#f7f5f0"
        :stroke="corAcao"
        stroke-width="2"
      />
      <circle
        :cx="CENTRO_X"
        :cy="CENTRO_Y"
        :r="RAIO_ANEL"
        fill="none"
        stroke="#171f1c"
        stroke-opacity="0.14"
        :stroke-width="ESPESSURA_ANEL"
      />
      <circle
        :cx="CENTRO_X"
        :cy="CENTRO_Y"
        :r="RAIO_ANEL"
        fill="none"
        :stroke="corAnel"
        :stroke-width="ESPESSURA_ANEL"
        stroke-linecap="round"
        :stroke-dasharray="CIRCUNFERENCIA"
        :stroke-dashoffset="offsetAnel"
        :transform="`rotate(-90 ${CENTRO_X} ${CENTRO_Y})`"
        :style="estiloAnel"
      />
      <g transform="translate(76 112) scale(0.48)">
        <RostoAnimal :especie="especie" cor="#14322b" detalhe="#cfa760" />
      </g>
    </svg>

    <figcaption class="mt-2 flex max-w-full flex-col items-center gap-1 text-center">
      <span class="max-w-full break-words font-titulo text-lg font-bold leading-tight text-tinta">
        {{ nome }}
      </span>
      <span v-if="produto" class="max-w-full break-words font-texto text-xs text-tinta/70">
        {{ produto }}
      </span>
      <span
        class="inline-flex items-center gap-2 rounded-pilula px-3 py-1 font-texto text-sm font-medium"
        :class="classeEstado"
      >
        {{ rotuloEstado }}
      </span>
      <span v-if="dataContato" class="font-texto text-xs text-tinta/70">
        {{ dataContato }}
      </span>
    </figcaption>

    <slot name="rodape" />
  </figure>
</template>
