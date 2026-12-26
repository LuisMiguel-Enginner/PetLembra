<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Botao from '~/components/ui/Botao.vue'
import { useApi } from '~/composables/useApi'
import type { ItemCalendario } from '~/lib/api/client'

const api = useApi()
const agora = new Date()
const deslocamento = ref(0)
const diaEscolhido = ref('')
const itens = ref<ItemCalendario[]>([])
const erro = ref('')

const primeiro = computed(() => new Date(agora.getFullYear(), agora.getMonth() + deslocamento.value, 1))
const mes = computed(
  () => `${primeiro.value.getFullYear()}-${String(primeiro.value.getMonth() + 1).padStart(2, '0')}`
)
const titulo = computed(() =>
  primeiro.value.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
)
const dias = computed(() => {
  const total = new Date(primeiro.value.getFullYear(), primeiro.value.getMonth() + 1, 0).getDate()
  return Array.from({ length: total }, (_, i) => {
    const data = `${mes.value}-${String(i + 1).padStart(2, '0')}`
    return { numero: i + 1, data, total: itens.value.filter((item) => item.dataContato === data).length }
  })
})
const lista = computed(() =>
  itens.value.filter((item) => !diaEscolhido.value || item.dataContato === diaEscolhido.value)
)
const br = (data: string) => data.split('-').reverse().join('/')

async function carregar() {
  erro.value = ''
  diaEscolhido.value = ''
  itens.value = []
  try {
    itens.value = (await api.buscarCalendario(mes.value)).itens
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível carregar o calendário.'
  }
}

function mudar(passo: number) {
  deslocamento.value += passo
  carregar()
}

onMounted(carregar)
</script>

<template>
  <div class="mt-4 flex flex-col gap-3 border-t border-tinta/10 pt-4">
    <div class="flex items-center justify-between gap-2">
      <Botao variante="fantasma" @click="mudar(-1)">Anterior</Botao>
      <h3 class="font-titulo text-lg font-semibold first-letter:uppercase" aria-live="polite">{{ titulo }}</h3>
      <Botao variante="fantasma" @click="mudar(1)">Próximo</Botao>
    </div>
    <p v-if="erro" role="alert" class="text-sm text-telha">{{ erro }}</p>

    <div class="grid grid-cols-7 gap-1 text-center">
      <span v-for="(d, i) in ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']" :key="i" class="text-xs text-tinta/60">{{ d }}</span>
      <span v-for="vazio in primeiro.getDay()" :key="`v${vazio}`" />
      <button
        v-for="dia in dias"
        :key="dia.data"
        type="button"
        class="min-h-[44px] rounded-lg border border-tinta/10 text-sm"
        :class="diaEscolhido === dia.data ? 'bg-verde text-nevoa' : dia.total ? 'bg-lima/30 font-semibold' : ''"
        :aria-pressed="diaEscolhido === dia.data"
        :aria-label="`${br(dia.data)}: ${dia.total} para chamar`"
        @click="diaEscolhido = diaEscolhido === dia.data ? '' : dia.data"
      >
        {{ dia.numero }}
        <span v-if="dia.total" class="block text-xs">{{ dia.total }}</span>
      </button>
    </div>

    <p v-if="!erro && !lista.length" class="text-sm text-tinta/60">Ninguém para chamar neste período.</p>
    <ul v-else class="flex flex-col divide-y divide-tinta/10">
      <li v-for="item in lista" :key="item.cicloId">
        <NuxtLink :to="`/animais/${item.animalId}`" class="flex min-h-[44px] flex-wrap justify-between gap-2 py-2 text-sm">
          <span><strong>{{ item.animal }}</strong> · {{ item.tutor }} · {{ item.produto }}</span>
          <span class="text-tinta/60">chamar {{ br(item.dataContato) }} · vence {{ br(item.dataVencimento) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
