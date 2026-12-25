<script setup lang="ts">
import { computed, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useApi } from '~/composables/useApi'
import { formatarDataCompleta, hojeSaoPaulo, somarDias } from '~/utils/datas'

definePageMeta({ layout: 'padrao' })

const api = useApi()

const hoje = hojeSaoPaulo()
const de = ref(somarDias(hoje, -29))
const ate = ref(hoje)
const periodo = ref({ de: de.value, ate: ate.value })

const { data, pending, error, refresh } = await useAsyncData('relatorio-resumo', () =>
  api.obterResumoRelatorio(periodo.value)
)

const avisados = computed(() => data.value?.avisados ?? 0)
const voltaram = computed(() => data.value?.voltaram ?? 0)
const percentual = computed(() => Math.round((data.value?.taxa ?? 0) * 100))
const semDados = computed(() => (data.value?.avisados ?? 0) === 0)
const periodoAplicado = computed(() => data.value?.periodo)

async function aplicar() {
  periodo.value = { de: de.value, ate: ate.value }
  await refresh()
}

async function usarUltimos30() {
  de.value = somarDias(hoje, -29)
  ate.value = hoje
  await aplicar()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Relatórios</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Quantos clientes foram lembrados e quantos voltaram a comprar.
      </p>
    </header>

    <form class="rounded-plaqueta bg-white p-4 shadow-plq" @submit.prevent="aplicar">
      <div class="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Campo v-model="de" rotulo="De" tipo="date" />
        <Campo v-model="ate" rotulo="Até" tipo="date" />
        <Botao tipo="submit" variante="secundario">Aplicar</Botao>
      </div>
      <div class="mt-3">
        <Botao variante="fantasma" @click="usarUltimos30">Últimos 30 dias</Botao>
      </div>
    </form>

    <Aviso v-if="error" tipo="erro" titulo="Não foi possível carregar o relatório">
      {{ error.message }}
    </Aviso>

    <p v-if="pending" class="font-texto text-sm text-tinta/60">Carregando o relatório…</p>

    <template v-else-if="!error">
      <Aviso v-if="semDados" tipo="info" titulo="Sem dados no período">
        Nenhum cliente foi lembrado entre {{ formatarDataCompleta(periodo.de) }} e
        {{ formatarDataCompleta(periodo.ate) }}. Ajuste o período ou aguarde novos contatos.
      </Aviso>

      <section v-else class="rounded-plaqueta bg-verde p-5 text-nevoa shadow-plq">
        <h2 class="sr-only">Resumo do período</h2>
        <p class="font-texto text-xs uppercase tracking-wide text-nevoa/70">Taxa de retorno</p>
        <p class="mt-1 font-titulo text-5xl font-bold text-lima">{{ percentual }}%</p>
        <div class="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-nevoa/15 pt-4">
          <div>
            <p class="font-titulo text-2xl font-semibold">{{ avisados }}</p>
            <p class="font-texto text-sm text-nevoa/70">clientes avisados</p>
          </div>
          <div>
            <p class="font-titulo text-2xl font-semibold">{{ voltaram }}</p>
            <p class="font-texto text-sm text-nevoa/70">voltaram a comprar</p>
          </div>
        </div>
      </section>

      <p v-if="periodoAplicado" class="font-texto text-sm text-tinta/60">
        Período: {{ formatarDataCompleta(periodoAplicado.de) }} a
        {{ formatarDataCompleta(periodoAplicado.ate) }}.
      </p>
    </template>
  </div>
</template>
