<script setup lang="ts">
import { useApi } from '~/composables/useApi'
import Botao from '~/components/ui/Botao.vue'

definePageMeta({ layout: 'autenticacao', publica: true })

const api = useApi()
const { data, error, refresh, pending } = await useAsyncData('status-plataforma', async () => {
  try {
    return await api.buscarStatusPlataforma()
  } catch (falha) {
    return {
      api: 'indisponivel',
      banco: 'indisponivel',
      verificadoEm: new Date().toISOString(),
      erro: falha instanceof Error ? falha.message : 'Não foi possível consultar o status.'
    }
  }
})
</script>

<template>
  <section class="flex flex-col gap-5">
    <header>
      <h1 class="font-titulo text-3xl font-bold">Status da plataforma</h1>
      <p class="mt-1 text-sm text-tinta/70">Verificação pontual da API e do banco.</p>
    </header>
    <p v-if="pending">Verificando serviços…</p>
    <p v-else-if="error" role="alert">{{ error.message }}</p>
    <dl v-else-if="data" class="flex flex-col gap-3 rounded-plaqueta border-2 border-tinta bg-giz p-4">
      <div class="flex justify-between gap-4">
        <dt>API</dt>
        <dd>{{ data.api }}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt>Banco de dados</dt>
        <dd>{{ data.banco }}</dd>
      </div>
      <div class="text-xs text-tinta/60">Verificado em {{ data.verificadoEm }}</div>
      <div v-if="'erro' in data" role="alert" class="text-sm text-telha">{{ data.erro }}</div>
    </dl>
    <Botao variante="secundario" @click="refresh">Verificar novamente</Botao>
    <NuxtLink to="/entrar" class="text-sm font-medium text-verde">Voltar para entrar</NuxtLink>
  </section>
</template>
