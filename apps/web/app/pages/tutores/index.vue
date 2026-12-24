<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Tutores</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">Quem compra na sua loja e seus animais.</p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      O cadastro e a busca de tutores e seus animais chegam na próxima onda.
    </Aviso>
  </div>
</template>
