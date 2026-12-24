<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, useId, watch } from 'vue'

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
    /** Cor do corpo da plaqueta (identidade da loja). */
    corBase?: string
    /** Cor do anel de ação (identidade da loja). */
    corAcao?: string
  }>(),
  {
    estado: 'em_dia',
    progresso: 0,
    tamanho: 'md',
    animar: false,
    corBase: '#12382b',
    corAcao: '#c8f04b'
  }
)

// Geometria do SVG (viewBox 0 0 200 240).
const CENTRO_X = 100
const CENTRO_Y = 150
const RAIO_ANEL = 66
const ESPESSURA_ANEL = 10
const CIRCUNFERENCIA = 2 * Math.PI * RAIO_ANEL

const idMask = useId()
const maskId = `plq-mask-${idMask}`

/** Limita o progresso ao intervalo 0..1 e trata NaN/valores não finitos. */
const progressoNormalizado = computed(() => {
  const valor = Number(props.progresso)
  if (!Number.isFinite(valor)) return 0
  return Math.min(1, Math.max(0, valor))
})

/** Quanto do anel ainda falta desenhar (circunferência × (1 − progresso)). */
const deslocamentoAnel = computed(() => CIRCUNFERENCIA * (1 - progressoNormalizado.value))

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

const classePonto = computed(() => (props.estado === 'atrasado' ? 'bg-telha' : 'bg-lima'))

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

const rotuloAcessivel = computed(() =>
  props.produto
    ? `${props.nome}, ${props.produto} — ${rotuloEstado.value}`
    : `${props.nome} — ${rotuloEstado.value}`
)

function prefereMovimentoReduzido(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const reduzMovimento = ref(prefereMovimentoReduzido())
const balancando = ref(false)

// Offset exibido no anel; permite reiniciar a transição quando `animar` dispara.
const offsetAnel = ref(deslocamentoAnel.value)
watch(deslocamentoAnel, (valor) => {
  offsetAnel.value = valor
})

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
    if (prefereMovimentoReduzido()) return

    balancando.value = true
    void reiniciarAnel()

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
    class="inline-flex flex-col items-center"
    :class="[classeTamanho, { 'animate-balancar': balancando }]"
    :data-progresso="progressoNormalizado"
  >
    <svg
      class="h-auto w-full"
      viewBox="0 0 200 240"
      role="img"
      :aria-label="rotuloAcessivel"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <mask :id="maskId" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="240">
          <rect x="4" y="4" width="192" height="232" rx="54" fill="#ffffff" />
          <circle cx="100" cy="46" r="13" fill="#000000" />
        </mask>
      </defs>

      <!-- Corpo da plaqueta: retângulo arredondado com furo no topo. -->
      <rect
        x="4"
        y="4"
        width="192"
        height="232"
        rx="54"
        :fill="corBase"
        :mask="`url(#${maskId})`"
      />

      <!-- Medalhão interno onde fica gravado o nome. -->
      <circle :cx="CENTRO_X" :cy="CENTRO_Y" r="74" fill="#f1f4ee" />

      <!-- Trilho do anel de ciclo. -->
      <circle
        :cx="CENTRO_X"
        :cy="CENTRO_Y"
        :r="RAIO_ANEL"
        fill="none"
        :stroke="corBase"
        stroke-opacity="0.15"
        :stroke-width="ESPESSURA_ANEL"
      />

      <!-- Preenchimento do anel conforme o progresso do ciclo. -->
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

      <!-- Nome do animal gravado. -->
      <text
        :x="CENTRO_X"
        :y="CENTRO_Y - 8"
        text-anchor="middle"
        dominant-baseline="central"
        fill="#12261e"
        class="font-titulo"
        font-size="30"
        font-weight="700"
      >
        {{ nome }}
      </text>

      <!-- Linha secundária discreta com o produto. -->
      <text
        v-if="produto"
        :x="CENTRO_X"
        :y="CENTRO_Y + 26"
        text-anchor="middle"
        dominant-baseline="central"
        fill="#12261e"
        fill-opacity="0.7"
        class="font-texto"
        font-size="13"
      >
        {{ produto }}
      </text>
    </svg>

    <figcaption class="mt-3 flex flex-col items-center gap-1 text-center">
      <span
        class="inline-flex items-center gap-2 rounded-pilula bg-nevoa px-3 py-1 font-texto text-sm font-medium text-tinta"
      >
        <span class="inline-block h-2 w-2 rounded-full" :class="classePonto" aria-hidden="true" />
        {{ rotuloEstado }}
      </span>
      <span v-if="dataContato" class="font-texto text-xs text-tinta/60">
        {{ dataContato }}
      </span>
    </figcaption>

    <slot name="rodape" />
  </figure>
</template>
