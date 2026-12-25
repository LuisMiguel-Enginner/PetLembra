<script setup lang="ts">
import { computed } from 'vue'

/**
 * Rosto do bicho desenhado à mão em SVG, escolhido pela espécie.
 *
 * O desenho é sempre original (traços e formas próprios), sem depender de
 * biblioteca de ícones, foto de banco de imagem ou emoji. A espécie é um texto
 * livre no contrato, então normalizamos (sem acento, minúsculo) e casamos por
 * palavra-chave; o que não casar vira a pata ("outro").
 */
type EspecieRosto = 'cachorro' | 'gato' | 'ave' | 'coelho' | 'cavalo' | 'bovino' | 'outro'

const props = withDefaults(
  defineProps<{
    /** Espécie em texto livre (ex.: "Cão", "Gato", "Calopsita"). */
    especie?: string
    /** Cor do pelo/penas (normalmente o giz, sobre a medalha escura). */
    cor?: string
    /** Cor dos traços (olhos, nariz, boca). */
    detalhe?: string
  }>(),
  {
    especie: '',
    cor: '#f7f6fd',
    detalhe: '#1d1442'
  }
)

const PALAVRAS: Array<[EspecieRosto, string[]]> = [
  ['cachorro', ['cachorro', 'cao', 'caozinho', 'dog', 'poodle', 'vira-lata', 'viralata']],
  ['gato', ['gato', 'gata', 'felino', 'cat', 'siames', 'persa']],
  [
    'ave',
    [
      'ave',
      'aves',
      'passaro',
      'calopsita',
      'papagaio',
      'periquito',
      'arara',
      'canario',
      'tucano',
      'galinha',
      'pato',
      'coruja'
    ]
  ],
  ['coelho', ['coelho', 'coelha', 'lebre', 'rabbit', 'mini lop']],
  ['cavalo', ['cavalo', 'egua', 'ponei', 'horse', 'mula', 'burro', 'jumento', 'potro']],
  ['bovino', ['bovino', 'boi', 'vaca', 'bezerro', 'touro', 'novilho', 'bufalo', 'gado', 'carneiro', 'ovelha']]
]

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

const rosto = computed<EspecieRosto>(() => {
  const texto = normalizar(props.especie ?? '')
  if (!texto) return 'outro'
  for (const [especie, palavras] of PALAVRAS) {
    if (palavras.some((palavra) => texto.includes(palavra))) return especie
  }
  return 'outro'
})

defineExpose({ rosto })
</script>

<template>
  <svg
    viewBox="0 0 100 100"
    width="100"
    height="100"
    aria-hidden="true"
    :data-rosto="rosto"
    xmlns="http://www.w3.org/2000/svg"
  >
    <!-- Cachorro: orelhas caídas e focinho arredondado. -->
    <g v-if="rosto === 'cachorro'">
      <ellipse cx="25" cy="42" rx="11" ry="21" :fill="cor" />
      <ellipse cx="75" cy="42" rx="11" ry="21" :fill="cor" />
      <ellipse cx="50" cy="54" rx="30" ry="28" :fill="cor" />
      <ellipse cx="50" cy="66" rx="17" ry="13" :fill="cor" :stroke="detalhe" stroke-width="2.5" />
      <circle cx="39" cy="47" r="4.5" :fill="detalhe" />
      <circle cx="61" cy="47" r="4.5" :fill="detalhe" />
      <ellipse cx="50" cy="61" rx="6" ry="4.5" :fill="detalhe" />
      <path
        d="M50 65v6M50 71c-3 3-7 3-9 1M50 71c3 3 7 3 9 1"
        fill="none"
        :stroke="detalhe"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </g>

    <!-- Gato: orelhas pontudas e bigodes. -->
    <g v-else-if="rosto === 'gato'">
      <path d="M22 48 28 16l18 20z" :fill="cor" />
      <path d="M78 48 72 16 54 36z" :fill="cor" />
      <ellipse cx="50" cy="56" rx="30" ry="27" :fill="cor" />
      <circle cx="40" cy="52" r="4.5" :fill="detalhe" />
      <circle cx="60" cy="52" r="4.5" :fill="detalhe" />
      <path d="M50 60l-4 5h8z" :fill="detalhe" />
      <path
        d="M28 60H16M28 67l-11 4M72 60h12M72 67l11 4"
        fill="none"
        :stroke="detalhe"
        stroke-width="2"
        stroke-linecap="round"
      />
    </g>

    <!-- Ave: topete, bico e olho redondo. -->
    <g v-else-if="rosto === 'ave'">
      <circle cx="50" cy="52" r="28" :fill="cor" />
      <path
        d="M50 24c-5-11 1-17 8-19-2 6 1 10 5 12"
        fill="none"
        :stroke="detalhe"
        stroke-width="3"
        stroke-linecap="round"
      />
      <path d="M50 52l16 7-16 7z" fill="#ffc233" :stroke="detalhe" stroke-width="2.5" />
      <circle cx="41" cy="45" r="4.5" :fill="detalhe" />
    </g>

    <!-- Coelho: orelhas longas e dentes. -->
    <g v-else-if="rosto === 'coelho'">
      <ellipse cx="39" cy="27" rx="8" ry="23" :fill="cor" />
      <ellipse cx="61" cy="27" rx="8" ry="23" :fill="cor" />
      <circle cx="50" cy="60" r="26" :fill="cor" />
      <circle cx="41" cy="57" r="4.5" :fill="detalhe" />
      <circle cx="59" cy="57" r="4.5" :fill="detalhe" />
      <path d="M50 64l-4 4h8z" :fill="detalhe" />
      <rect x="45" y="70" width="10" height="9" rx="2" fill="#ffffff" :stroke="detalhe" stroke-width="2" />
      <path d="M50 70v9" :stroke="detalhe" stroke-width="2" />
    </g>

    <!-- Cavalo: face comprida com crina. -->
    <g v-else-if="rosto === 'cavalo'">
      <path d="M34 24 40 8l8 14z" :fill="cor" />
      <path d="M66 24 60 8l-8 14z" :fill="cor" />
      <ellipse cx="50" cy="54" rx="24" ry="34" :fill="cor" />
      <path
        d="M28 34c-7 10-7 26 2 38M72 34c7 10 7 26-2 38"
        fill="none"
        :stroke="detalhe"
        stroke-width="3"
        stroke-linecap="round"
      />
      <circle cx="40" cy="48" r="4.5" :fill="detalhe" />
      <circle cx="60" cy="48" r="4.5" :fill="detalhe" />
      <ellipse cx="44" cy="76" rx="3.5" ry="4.5" :fill="detalhe" />
      <ellipse cx="56" cy="76" rx="3.5" ry="4.5" :fill="detalhe" />
    </g>

    <!-- Bovino: chifres e focinho largo. -->
    <g v-else-if="rosto === 'bovino'">
      <path d="M27 34C18 30 15 21 20 15c6 2 10 9 10 15" :fill="cor" :stroke="detalhe" stroke-width="2.5" />
      <path d="M73 34c9-4 12-13 7-19-6 2-10 9-10 15" :fill="cor" :stroke="detalhe" stroke-width="2.5" />
      <ellipse cx="21" cy="54" rx="10" ry="6" :fill="cor" />
      <ellipse cx="79" cy="54" rx="10" ry="6" :fill="cor" />
      <ellipse cx="50" cy="56" rx="30" ry="26" :fill="cor" />
      <circle cx="39" cy="52" r="4.5" :fill="detalhe" />
      <circle cx="61" cy="52" r="4.5" :fill="detalhe" />
      <ellipse cx="50" cy="71" rx="15" ry="11" :fill="cor" :stroke="detalhe" stroke-width="2.5" />
      <ellipse cx="44" cy="71" rx="3" ry="4" :fill="detalhe" />
      <ellipse cx="56" cy="71" rx="3" ry="4" :fill="detalhe" />
    </g>

    <!-- Outro: pata, para quem não é cão, gato, ave, coelho, cavalo ou bovino. -->
    <g v-else :fill="cor">
      <ellipse cx="50" cy="63" rx="19" ry="15" />
      <circle cx="31" cy="44" r="8.5" />
      <circle cx="46" cy="36" r="8.5" />
      <circle cx="62" cy="38" r="8.5" />
      <circle cx="75" cy="52" r="8.5" />
    </g>
  </svg>
</template>
