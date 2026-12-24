<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Produtos</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Os produtos que definem quando cada cliente volta.
      </p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      O cadastro de produtos e a duração de cada ciclo chegam na próxima onda.
    </Aviso>
  </div>
</template>
