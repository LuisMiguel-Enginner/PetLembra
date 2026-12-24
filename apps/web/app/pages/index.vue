<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Hoje</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">Quem você deve chamar de volta neste dia.</p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      A fila de chamadas do dia chega na próxima onda. Aqui você vai ver cada cliente a chamar e
      registrar o resultado do contato.
    </Aviso>
  </div>
</template>
