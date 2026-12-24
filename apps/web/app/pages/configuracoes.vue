<script setup lang="ts">
import Aviso from '~/components/ui/Aviso.vue'

definePageMeta({ layout: 'padrao' })
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Configurações</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Dados da loja, usuários e modelos de mensagem.
      </p>
    </header>

    <Aviso tipo="info" titulo="Tela em construção">
      As configurações da loja e da equipe chegam na próxima onda.
    </Aviso>
  </div>
</template>
