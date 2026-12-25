<script setup lang="ts">
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Botao from '~/components/ui/Botao.vue'
import { useApi } from '~/composables/useApi'
import { useContatoPendente } from '~/composables/useContatoPendente'
import { useSessao } from '~/composables/useSessao'
import {
  formatarDataCompleta,
  formatarDiaMes,
  hojeSaoPaulo,
  rotuloDiaSemana
} from '~/utils/datas'

definePageMeta({ layout: 'padrao' })

const api = useApi()
const { loja } = useSessao()
const { definir } = useContatoPendente()

const hoje = hojeSaoPaulo()
const dataSelecionada = ref(hoje)

const { data, pending, error } = await useAsyncData(
  'fila',
  () => api.buscarFila(dataSelecionada.value),
  { watch: [dataSelecionada] }
)

const corBase = computed(() => loja.value?.corBase ?? '#3d2fd1')
const corAcao = computed(() => loja.value?.corAcao ?? '#ffc233')

const total = computed(() => data.value?.total ?? 0)
const dias = computed(() => data.value?.regua.dias ?? [])
const itens = computed(() => data.value?.itens ?? [])

function voltarParaHoje() {
  dataSelecionada.value = hoje
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-titulo text-3xl font-bold tracking-tight text-tinta sm:text-4xl">Hoje</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">
          Quem você deve chamar de volta em {{ formatarDataCompleta(dataSelecionada) }}.
        </p>
      </div>
      <Botao v-if="dataSelecionada !== hoje" variante="fantasma" @click="voltarParaHoje">
        Voltar para hoje
      </Botao>
    </header>

    <EstadoBicho v-if="error" tom="erro" titulo="Não foi possível carregar a fila">
      {{ error.message }}
    </EstadoBicho>

    <!-- Contador grande: quantos ficam a chamar no dia escolhido. -->
    <section
      class="flex items-center gap-4 rounded-plaqueta border-2 border-tinta bg-indigo px-5 py-4"
    >
      <span class="font-titulo text-5xl font-bold leading-none text-giz sm:text-6xl">
        {{ total }}
      </span>
      <span class="font-texto text-base font-bold uppercase tracking-wide text-giz sm:text-lg">
        a chamar
      </span>
    </section>

    <!-- Régua da semana: cada dia é clicável. -->
    <section class="rounded-plaqueta border-2 border-tinta bg-giz p-3 sm:p-4">
      <h2 class="font-titulo text-lg font-semibold text-tinta">Régua da semana</h2>

      <div class="mt-3 grid grid-cols-7 gap-1">
        <button
          v-for="dia in dias"
          :key="dia.data"
          type="button"
          class="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-1 rounded-plaqueta border-2 px-0.5 py-2 font-texto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-giz sm:px-1"
          :class="
            dia.data === dataSelecionada
              ? 'border-tinta bg-indigo text-giz'
              : 'border-tinta/20 bg-giz text-tinta hover:border-tinta/50'
          "
          :aria-pressed="dia.data === dataSelecionada"
          @click="dataSelecionada = dia.data"
        >
          <span class="text-[10px] uppercase tracking-wide opacity-80 sm:text-[11px]">
            {{ rotuloDiaSemana(dia.data) }}
          </span>
          <span class="font-titulo text-base font-semibold">{{ formatarDiaMes(dia.data) }}</span>
          <span
            class="inline-flex min-w-[20px] items-center justify-center rounded-pilula px-1.5 text-[11px] font-bold"
            :class="
              dia.quantidade > 0
                ? 'bg-gema text-tinta'
                : dia.data === dataSelecionada
                  ? 'bg-giz/20 text-giz'
                  : 'bg-tinta/10 text-tinta/70'
            "
          >
            {{ dia.quantidade }}
          </span>
        </button>
      </div>
    </section>

    <!-- Varal: a fila de medalhas penduradas, atrasados primeiro. -->
    <section class="flex flex-col gap-3">
      <h2 class="font-titulo text-lg font-semibold text-tinta">Varal de coleiras</h2>

      <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando a fila…" />

      <EstadoBicho
        v-else-if="itens.length === 0"
        especie="cachorro"
        tom="vazio"
        titulo="Nada para chamar neste dia"
      >
        Quando chegar a data de contato de um cliente, a plaqueta dele aparece aqui.
      </EstadoBicho>

      <div v-else class="relative">
        <!-- Corda do varal: barra fina em tinta (desktop). -->
        <span class="hidden h-1 w-full rounded-pilula bg-tinta sm:block" aria-hidden="true" />

        <div class="relative">
          <!-- Trilho vertical (celular): as medalhas pendem em coluna. -->
          <span
            class="absolute left-0 top-0 h-full w-0.5 rounded-pilula bg-tinta sm:hidden"
            aria-hidden="true"
          />

          <ul class="flex flex-col gap-5 pl-6 sm:grid sm:grid-cols-2 sm:gap-6 sm:pl-0 lg:grid-cols-4">
            <li
              v-for="item in itens"
              :key="item.ciclo.id"
              class="relative flex items-center sm:flex-col sm:items-center"
            >
              <!-- Corda curta que prende a medalha (trilho no celular, corda no desktop). -->
              <span
                class="absolute -left-6 top-8 h-0.5 w-6 bg-tinta sm:hidden"
                aria-hidden="true"
              />
              <span class="hidden h-5 w-0.5 bg-tinta sm:block" aria-hidden="true" />

              <NuxtLink
                :to="`/contato/${item.ciclo.id}`"
                class="flex flex-col items-center rounded-plaqueta p-2 transition-transform motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-giz"
                @click="definir(item)"
              >
                <Plaqueta
                  :nome="item.animal.nome"
                  :estado="item.estadoPlaqueta"
                  :progresso="item.ciclo.progresso"
                  :produto="item.produto.nome"
                  :data-contato="formatarDiaMes(item.dataContato)"
                  :especie="item.animal.especie"
                  :cor-base="corBase"
                  :cor-acao="corAcao"
                  tamanho="sm"
                />
                <span class="mt-2 font-texto text-xs text-tinta/60">{{ item.tutor.nome }}</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>
