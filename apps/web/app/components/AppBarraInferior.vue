<script setup lang="ts">
import { computed } from 'vue'
import { ehItemAtivo, ITENS_BARRA_INFERIOR } from '~/utils/navegacao'

const rota = useRoute()
const caminhoAtual = computed(() => rota.path)
</script>

<template>
  <nav
    aria-label="Navegação principal"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-nevoa/15 bg-verde text-nevoa md:hidden"
    style="padding-bottom: env(safe-area-inset-bottom)"
  >
    <ul class="mx-auto flex max-w-lg items-stretch">
      <li v-for="item in ITENS_BARRA_INFERIOR" :key="item.caminho" class="flex-1">
        <NuxtLink
          :to="item.caminho"
          :aria-current="ehItemAtivo(caminhoAtual, item.caminho) ? 'page' : undefined"
          class="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 font-texto text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lima"
          :class="
            ehItemAtivo(caminhoAtual, item.caminho)
              ? 'font-semibold text-lima'
              : 'text-nevoa/75 hover:text-nevoa'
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
