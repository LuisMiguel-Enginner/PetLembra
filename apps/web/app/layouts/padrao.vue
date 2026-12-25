<script setup lang="ts">
import AppBarraInferior from '~/components/AppBarraInferior.vue'
import AppMenuLateral from '~/components/AppMenuLateral.vue'
import RegistrarCompra from '~/components/RegistrarCompra.vue'
import Botao from '~/components/ui/Botao.vue'
import { useSessao } from '~/composables/useSessao'

const { loja, sair } = useSessao()

async function encerrarSessao() {
  await sair()
  return navigateTo('/entrar')
}
</script>

<template>
  <div class="min-h-dvh bg-giz text-tinta">
    <!-- Menu lateral: só no computador. -->
    <aside class="fixed inset-y-0 left-0 z-20 hidden md:block">
      <AppMenuLateral />
    </aside>

    <div class="flex min-h-dvh flex-col md:pl-64">
      <header class="sticky top-0 z-10 border-b-2 border-tinta bg-giz">
        <div class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div class="min-w-0">
            <p class="font-texto text-xs uppercase tracking-wide text-tinta/60">Loja</p>
            <p class="truncate font-titulo text-base font-semibold">
              {{ loja?.nome ?? 'PetLembra' }}
            </p>
          </div>
          <Botao variante="fantasma" class="shrink-0" @click="encerrarSessao">Sair</Botao>
        </div>
      </header>

      <main class="mx-auto w-full max-w-5xl flex-1 px-4 pb-32 pt-6 md:pb-10">
        <slot />
      </main>
    </div>

    <!-- Barra inferior: só no celular. -->
    <AppBarraInferior />

    <!-- Fluxo global de registrar compra, aberto pelo botão central. -->
    <RegistrarCompra />
  </div>
</template>
