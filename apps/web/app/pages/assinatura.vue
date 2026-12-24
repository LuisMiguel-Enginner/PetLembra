<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Assinatura</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">O plano da sua loja no PetLembra.</p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      O plano, o status e a cobrança da assinatura chegam em uma próxima onda.
    </Aviso>
  </div>
</template>
