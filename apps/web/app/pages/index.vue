<script setup lang="ts">
import CalendarioMes from '~/components/CalendarioMes.vue'
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import Aviso from '~/components/ui/Aviso.vue'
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

const { data, pending, error, refresh } = await useAsyncData(
  'fila',
  () => api.buscarFila(dataSelecionada.value),
  { watch: [dataSelecionada] }
)

const corBase = computed(() => loja.value?.corBase ?? '#14322b')
const corAcao = computed(() => loja.value?.corAcao ?? '#cfa760')

const total = computed(() => data.value?.total ?? 0)
const dias = computed(() => data.value?.regua.dias ?? [])
const itens = computed(() => data.value?.itens ?? [])

const ultimaCompra = useState<{ id: string; animal: string } | null>('ultima-compra', () => null)
const calendarioAberto = ref(false)
const erroDesfazer = ref('')

async function desfazerCompra() {
  if (!ultimaCompra.value) return
  erroDesfazer.value = ''
  try {
    await api.desfazerContato(ultimaCompra.value.id)
    ultimaCompra.value = null
    await refresh()
  } catch {
    erroDesfazer.value = 'Não foi possível desfazer. Tente de novo.'
  }
}

function voltarParaHoje() {
  dataSelecionada.value = hoje
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-titulo text-3xl font-bold tracking-tight">Hoje</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">
          Quem você deve chamar de volta em {{ formatarDataCompleta(dataSelecionada) }}.
        </p>
      </div>
      <Botao v-if="dataSelecionada !== hoje" variante="fantasma" @click="voltarParaHoje">
        Voltar para hoje
      </Botao>
    </header>

    <Aviso v-if="ultimaCompra" tipo="atencao" :titulo="`Compra de ${ultimaCompra.animal} registrada`">
      <p v-if="erroDesfazer" role="alert">{{ erroDesfazer }}</p>
      <Botao variante="fantasma" @click="desfazerCompra">Desfazer</Botao>
    </Aviso>

    <Aviso v-if="error" tipo="erro" titulo="Não foi possível carregar a fila">
      {{ error.message }}
    </Aviso>

    <!-- Régua da semana: cada dia é clicável. -->
    <section class="rounded-plaqueta bg-white p-4 shadow-plq">
      <div class="flex items-baseline justify-between gap-2">
        <h2 class="font-titulo text-lg font-semibold">Régua da semana</h2>
        <p class="font-texto text-sm text-tinta/60">
          <span class="font-titulo text-2xl font-bold text-verde">{{ total }}</span>
          a chamar
        </p>
      </div>

      <div class="mt-3 grid grid-cols-7 gap-1">
        <button
          v-for="dia in dias"
          :key="dia.data"
          type="button"
          class="flex min-w-0 min-h-[64px] flex-col items-center justify-center gap-1 rounded-plaqueta border px-0.5 py-2 font-texto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde sm:px-1"
          :class="
            dia.data === dataSelecionada
              ? 'border-verde bg-verde text-nevoa'
              : 'border-tinta/10 bg-nevoa text-tinta hover:border-verde/40'
          "
          :aria-pressed="dia.data === dataSelecionada"
          @click="dataSelecionada = dia.data"
        >
          <span class="text-[10px] uppercase tracking-wide opacity-80 sm:text-[11px]">
            {{ rotuloDiaSemana(dia.data) }}
          </span>
          <span class="font-titulo text-base font-semibold">{{ formatarDiaMes(dia.data) }}</span>
          <span
            class="inline-flex min-w-[20px] items-center justify-center rounded-pilula px-1.5 text-[11px] font-semibold"
            :class="
              dia.data === dataSelecionada
                ? 'bg-lima text-tinta'
                : dia.quantidade > 0
                  ? 'bg-telha/15 text-telha'
                  : 'bg-tinta/10 text-tinta/70'
            "
          >
            {{ dia.quantidade }}
          </span>
        </button>
      </div>
      <Botao variante="fantasma" :aria-expanded="calendarioAberto" @click="calendarioAberto = !calendarioAberto">
        {{ calendarioAberto ? 'Recolher calendário' : 'Expandir calendário' }}
      </Botao>
      <CalendarioMes v-if="calendarioAberto" />
    </section>

    <!-- Fila de plaquetas, atrasados primeiro. -->
    <section class="flex flex-col gap-3">
      <h2 class="font-titulo text-lg font-semibold">Plaquetas penduradas</h2>

      <p v-if="pending" class="font-texto text-sm text-tinta/60">Carregando a fila…</p>

      <Aviso v-else-if="itens.length === 0" tipo="info" titulo="Nada para chamar neste dia">
        Quando chegar a data de contato de um cliente, a plaqueta dele aparece aqui.
      </Aviso>

      <ul v-else class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <li v-for="item in itens" :key="item.ciclo.id">
          <NuxtLink
            :to="`/contato/${item.ciclo.id}`"
            class="flex h-full flex-col items-center rounded-plaqueta bg-white p-4 text-center shadow-plq transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
            @click="definir(item)"
          >
            <Plaqueta
              :nome="item.animal.nome"
              :estado="item.estadoPlaqueta"
              :progresso="item.ciclo.progresso"
              :produto="item.produto.nome"
              :data-contato="formatarDiaMes(item.dataContato)"
              :cor-base="corBase"
              :cor-acao="corAcao"
              tamanho="sm"
            />
            <span class="mt-2 font-texto text-xs text-tinta/60">{{ item.tutor.nome }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>
