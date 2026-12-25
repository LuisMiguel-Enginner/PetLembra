<script setup lang="ts">
import { computed } from 'vue'
import Botao from '~/components/ui/Botao.vue'
import { useRegistroCompra } from '~/composables/useRegistroCompra'
import { ACAO_REGISTRAR_COMPRA, ehItemAtivo, ITENS_NAVEGACAO } from '~/utils/navegacao'

const rota = useRoute()
const caminhoAtual = computed(() => rota.path)
const { abrir } = useRegistroCompra()
</script>

<template>
  <nav
    aria-label="Navegação principal"
    class="flex h-full w-64 flex-col border-r-2 border-tinta bg-indigo px-3 py-5 text-giz"
  >
    <NuxtLink
      to="/"
      class="flex min-h-[44px] items-center gap-2 rounded-plaqueta px-2 font-titulo text-xl font-bold tracking-tight text-giz focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gema"
    >
      <span
        class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-gema font-titulo text-base font-bold text-tinta"
        aria-hidden="true"
      >
        P
      </span>
      PetLembra
    </NuxtLink>

    <div class="mt-6">
      <Botao variante="secundario" largura-total @click="abrir">
        {{ ACAO_REGISTRAR_COMPRA.rotulo }}
      </Botao>
    </div>

    <ul class="mt-5 flex flex-1 flex-col gap-1">
      <li v-for="item in ITENS_NAVEGACAO" :key="item.caminho">
        <NuxtLink
          :to="item.caminho"
          :aria-current="ehItemAtivo(caminhoAtual, item.caminho) ? 'page' : undefined"
          class="flex min-h-[44px] items-center gap-3 rounded-plaqueta px-3 py-2 font-texto text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gema"
          :class="
            ehItemAtivo(caminhoAtual, item.caminho)
              ? 'border-2 border-tinta bg-gema font-bold text-tinta'
              : 'border-2 border-transparent text-giz/80 hover:bg-giz/10 hover:text-giz'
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
