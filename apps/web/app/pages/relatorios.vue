<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Relatórios</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Quantos clientes foram lembrados e quantos voltaram a comprar.
      </p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      Os relatórios de avisos e retornos chegam na próxima onda.
    </Aviso>
  </div>
</template>
