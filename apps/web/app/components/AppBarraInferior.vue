<script setup lang="ts">
import { computed } from 'vue'
import { useRegistroCompra } from '~/composables/useRegistroCompra'
import { ACAO_REGISTRAR_COMPRA, ehItemAtivo, ITENS_BARRA_INFERIOR } from '~/utils/navegacao'

const rota = useRoute()
const caminhoAtual = computed(() => rota.path)
const { abrir } = useRegistroCompra()

// O botão central fica entre os dois primeiros e os dois últimos itens.
const itensEsquerda = computed(() => ITENS_BARRA_INFERIOR.slice(0, 2))
const itensDireita = computed(() => ITENS_BARRA_INFERIOR.slice(2, 4))
</script>

<template>
  <nav
    aria-label="Navegação principal"
    class="fixed inset-x-0 bottom-0 z-30 border-t-2 border-tinta bg-indigo text-giz md:hidden"
    style="padding-bottom: env(safe-area-inset-bottom)"
  >
    <ul class="mx-auto flex max-w-lg items-stretch">
      <li v-for="item in itensEsquerda" :key="item.caminho" class="flex-1">
        <NuxtLink
          :to="item.caminho"
          :aria-current="ehItemAtivo(caminhoAtual, item.caminho) ? 'page' : undefined"
          class="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-1.5 font-texto text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gema"
          :class="
            ehItemAtivo(caminhoAtual, item.caminho)
              ? 'font-bold text-gema'
              : 'text-giz/75 hover:text-giz'
          "
        >
          <svg
            class="h-6 w-6 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-for="(d, indice) in item.icone" :key="indice" :d="d" />
          </svg>
          <span>{{ item.rotulo }}</span>
        </NuxtLink>
      </li>

      <!-- Botão central: registrar compra -->
      <li class="relative flex w-20 items-stretch">
        <button
          type="button"
          class="flex min-h-[60px] w-full flex-col items-center justify-end gap-0.5 px-1 pb-1.5 pt-1 font-texto text-[10px] leading-tight text-gema focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gema"
          @click="abrir"
        >
          <span
            class="absolute -top-6 left-1/2 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-pilula border-2 border-tinta bg-gema text-tinta shadow-solida"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              class="h-7 w-7"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path v-for="(d, indice) in ACAO_REGISTRAR_COMPRA.icone" :key="indice" :d="d" />
            </svg>
          </span>
          <span class="font-bold">Registrar compra</span>
        </button>
      </li>

      <li v-for="item in itensDireita" :key="item.caminho" class="flex-1">
        <NuxtLink
          :to="item.caminho"
          :aria-current="ehItemAtivo(caminhoAtual, item.caminho) ? 'page' : undefined"
          class="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-1.5 font-texto text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gema"
          :class="
            ehItemAtivo(caminhoAtual, item.caminho)
              ? 'font-bold text-gema'
              : 'text-giz/75 hover:text-giz'
          "
        >
          <svg
            class="h-6 w-6 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-for="(d, indice) in item.icone" :key="indice" :d="d" />
          </svg>
          <span>{{ item.rotulo }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
