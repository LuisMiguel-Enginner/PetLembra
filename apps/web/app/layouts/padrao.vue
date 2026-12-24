<script setup lang="ts">
import AppMenuLateral from '~/components/AppMenuLateral.vue'
import AppBarraInferior from '~/components/AppBarraInferior.vue'
import Botao from '~/components/ui/Botao.vue'
import { useSessao } from '~/composables/useSessao'

const { loja, sair } = useSessao()

async function encerrarSessao() {
  await sair()
  return navigateTo('/entrar')
}
</script>

<template>
  <div class="min-h-dvh bg-nevoa text-tinta">
    <!-- Menu lateral: só no computador. -->
    <aside class="fixed inset-y-0 left-0 z-20 hidden md:block">
      <AppMenuLateral />
    </aside>

    <div class="flex min-h-dvh flex-col md:pl-64">
      <header class="sticky top-0 z-10 border-b border-verde/10 bg-nevoa/85 backdrop-blur">
        <div class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div class="min-w-0">
            <p class="font-texto text-xs text-tinta/60">Loja</p>
            <p class="truncate font-titulo text-base font-semibold">
              {{ loja?.nome ?? 'PetLembra' }}
            </p>
          </div>
          <Botao variante="fantasma" class="shrink-0" @click="encerrarSessao">Sair</Botao>
        </div>
      </header>

      <main class="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:pb-10">
        <slot />
      </main>
    </div>

    <!-- Barra inferior: só no celular. -->
    <AppBarraInferior />
  </div>
</template>
