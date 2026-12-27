<script setup lang="ts">
import Botao from '~/components/ui/Botao.vue'
import { useSessao } from '~/composables/useSessao'

const { usuario, sair } = useSessao()

async function encerrarSessao() {
  await sair()
  return navigateTo('/entrar')
}
</script>

<template>
  <div class="min-h-dvh bg-giz text-tinta">
    <header class="border-b-2 border-tinta bg-indigo text-giz">
      <div class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
          <span
            class="grid h-8 w-8 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-gema font-titulo text-base font-bold text-tinta"
            aria-hidden="true"
          >
            P
          </span>
          <div class="min-w-0">
            <p class="font-texto text-xs text-giz/70">Administração da plataforma</p>
            <p class="truncate font-titulo text-base font-semibold">
              {{ usuario?.nome ?? 'PetLembra' }}
            </p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <NuxtLink
            to="/admin/suporte"
            class="min-h-[44px] inline-flex items-center text-sm font-medium text-giz"
            >Suporte</NuxtLink
          >
          <NuxtLink
            to="/admin/seguranca"
            class="min-h-[44px] inline-flex items-center text-sm font-medium text-giz"
            >Segurança</NuxtLink
          >
          <Botao variante="secundario" class="shrink-0" @click="encerrarSessao">Sair</Botao>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-5xl px-4 py-6">
      <slot />
    </main>
  </div>
</template>
