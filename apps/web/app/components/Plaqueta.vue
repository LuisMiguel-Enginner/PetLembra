<script setup lang="ts">
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import RostoAnimal from '~/components/RostoAnimal.vue'
import Selo from '~/components/ui/Selo.vue'

/**
 * Plaqueta da direção "Varal de coleiras": cada animal é uma medalha redonda
 * pendurada numa coleira colorida. O rosto do bicho fica gravado na medalha, o
 * anel em volta mostra o ciclo e, embaixo, fora da medalha, ficam o nome grande,
 * o estado (sempre em texto, nunca só cor) e a data legível.
 *
 * Mesmas props de antes, mais `especie`.
 */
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
    /** Quando vira verdadeiro, a medalha gira uma vez e fica menta (comprou). */
    animar?: boolean
    /** Espécie do animal; escolhe o rosto desenhado (ver RostoAnimal). */
    especie?: string
    /** Cor do corpo da medalha (identidade da loja). */
    corBase?: string
    /** Cor da coleira (identidade da loja). */
    corAcao?: string
  }>(),
  {
    estado: 'em_dia',
    progresso: 0,
    tamanho: 'md',
    animar: false,
    especie: '',
    corBase: '#3d2fd1',
    corAcao: '#ffc233'
  }
)

// Geometria do SVG (viewBox 0 0 200 250).
const CENTRO_X = 100
const CENTRO_Y = 150
const RAIO_ANEL = 88
const ESPESSURA_ANEL = 9
const CIRCUNFERENCIA = 2 * Math.PI * RAIO_ANEL

const idBase = useId()
const nomeId = `plq-nome-${idBase}`

const progressoNormalizado = computed(() => {
  const valor = Number(props.progresso)
  if (!Number.isFinite(valor)) return 0
  return Math.min(1, Math.max(0, valor))
})

const offsetAnel = ref(CIRCUNFERENCIA * (1 - progressoNormalizado.value))
watch(progressoNormalizado, (valor) => {
  offsetAnel.value = CIRCUNFERENCIA * (1 - valor)
})

const CORES_ESTADO: Record<Estado, string> = {
  em_dia: '#2fd4a0',
  chamar_hoje: '#ffc233',
  atrasado: '#ff6044'
}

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

const corAnel = computed(() => (comprado.value ? '#2fd4a0' : CORES_ESTADO[props.estado]))

/* ----- Contraste do rosto sobre a cor da loja ----- */
function luminancia(hex: string): number {
  const limpo = hex.replace('#', '')
  const cheio =
    limpo.length === 3
      ? limpo
          .split('')
          .map((c) => c + c)
          .join('')
      : limpo
  const r = parseInt(cheio.slice(0, 2), 16) / 255
  const g = parseInt(cheio.slice(2, 4), 16) / 255
  const b = parseInt(cheio.slice(4, 6), 16) / 255
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const fundoClaro = computed(() => luminancia(props.corBase) > 0.6)
const corRosto = computed(() => (fundoClaro.value ? '#1d1442' : '#f7f6fd'))
const corDetalhe = computed(() => (fundoClaro.value ? '#f7f6fd' : '#1d1442'))

const classeTamanho = computed(() => {
  switch (props.tamanho) {
    case 'sm':
      return 'w-28'
    case 'lg':
      return 'w-56'
    default:
      return 'w-40'
  }
})

/* ----- Movimento: balança no toque/hover, gira uma vez ao comprar ----- */
function prefereMovimentoReduzido(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const reduzMovimento = ref(prefereMovimentoReduzido())
const comprado = ref(false)
const girando = ref(false)
let temporizador: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.animar,
  (novo, anterior) => {
    if (!novo || anterior) return
    comprado.value = true
    if (prefereMovimentoReduzido()) return
    girando.value = true
    if (temporizador) clearTimeout(temporizador)
    temporizador = setTimeout(() => {
      girando.value = false
    }, 700)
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
    class="group inline-flex flex-col items-center"
    :class="classeTamanho"
    :data-progresso="progressoNormalizado"
  >
    <svg
      class="h-auto w-full origin-center"
      :class="
        girando
          ? 'animate-girar'
          : 'group-hover:animate-balancar group-focus-within:animate-balancar active:animate-balancar'
      "
      viewBox="0 0 200 250"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- Coleira colorida, com a argola que prende a medalha. -->
      <rect
        x="46"
        y="10"
        width="108"
        height="24"
        rx="12"
        :fill="corAcao"
        stroke="#1d1442"
        stroke-width="3"
      />
      <circle cx="100" cy="46" r="11" fill="none" stroke="#1d1442" stroke-width="4" />
      <circle cx="100" cy="46" r="4" fill="#1d1442" />

      <!-- Medalha redonda com o rosto gravado. -->
      <circle cx="100" cy="150" r="76" :fill="corBase" stroke="#1d1442" stroke-width="4" />
      <g transform="translate(67 117) scale(0.66)">
        <RostoAnimal :especie="especie" :cor="corRosto" :detalhe="corDetalhe" />
      </g>

      <!-- Anel do ciclo: trilho discreto + preenchimento pelo progresso. -->
      <circle
        :cx="CENTRO_X"
        :cy="CENTRO_Y"
        :r="RAIO_ANEL"
        fill="none"
        stroke="#1d1442"
        stroke-opacity="0.18"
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
    </svg>

    <figcaption class="mt-2 flex flex-col items-center gap-1 text-center">
      <span :id="nomeId" class="font-titulo text-lg font-bold leading-tight text-tinta sm:text-xl">
        {{ nome }}
      </span>
      <span v-if="produto" class="font-texto text-xs text-tinta/60">{{ produto }}</span>
      <Selo :estado="estado" :texto="rotuloEstado" />
      <span v-if="dataContato" class="font-texto text-xs font-semibold text-tinta">
        {{ dataContato }}
      </span>
    </figcaption>

    <slot name="rodape" />
  </figure>
</template>
