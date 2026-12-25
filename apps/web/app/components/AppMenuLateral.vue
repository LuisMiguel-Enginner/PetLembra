<script setup lang="ts">
import { computed } from 'vue'
import { ehItemAtivo, ITENS_NAVEGACAO } from '~/utils/navegacao'

const rota = useRoute()
const caminhoAtual = computed(() => rota.path)
</script>

<template>
  <nav
    aria-label="Navegação principal"
    class="flex h-full w-64 flex-col bg-verde px-3 py-5 text-nevoa"
  >
    <NuxtLink
      to="/"
      class="flex min-h-[44px] items-center gap-2 rounded-plaqueta px-2 font-titulo text-xl font-bold tracking-tight text-nevoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lima"
    >
      <span
        class="grid h-8 w-8 shrink-0 place-items-center rounded-pilula bg-lima font-titulo text-base font-bold text-tinta"
        aria-hidden="true"
      >
        P
      </span>
      PetLembra
    </NuxtLink>

    <ul class="mt-6 flex flex-1 flex-col gap-1">
      <li v-for="item in ITENS_NAVEGACAO" :key="item.caminho">
        <NuxtLink
          :to="item.caminho"
          :aria-current="ehItemAtivo(caminhoAtual, item.caminho) ? 'page' : undefined"
          class="flex min-h-[44px] items-center gap-3 rounded-plaqueta px-3 py-2 font-texto text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lima"
          :class="
            ehItemAtivo(caminhoAtual, item.caminho)
              ? 'bg-lima font-semibold text-tinta'
              : 'text-nevoa/75 hover:bg-nevoa/10 hover:text-nevoa'
          "
        >
          <svg
            class="h-5 w-5 shrink-0"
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
