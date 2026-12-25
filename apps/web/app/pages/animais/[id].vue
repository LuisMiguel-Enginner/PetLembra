<script setup lang="ts">
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { useSessao } from '~/composables/useSessao'
import { ErroApi } from '~/lib/api/client'
import { estadoPlaqueta, formatarDataCompleta, hojeSaoPaulo } from '~/utils/datas'
import { TIPOS_EVENTO, TIPOS_PRODUTO, type Produto } from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const rota = useRoute()
const id = rota.params.id as string
const api = useApi()
const { loja } = useSessao()
const hoje = hojeSaoPaulo()

const {
  data: ficha,
  pending,
  error,
  refresh
} = await useAsyncData(`animal-${id}`, () => api.buscarAnimal(id))
const {
  data: produtos,
  pending: carregandoProdutos,
  error: erroProdutos
} = await useAsyncData(`produtos-ficha-${id}`, () => api.listarProdutos())

const animal = computed(() => ficha.value?.animal ?? null)
const tutor = computed(() => ficha.value?.tutor ?? null)
const plaquetas = computed(() => ficha.value?.plaquetas ?? [])
const linhaDoTempo = computed(() => ficha.value?.linhaDoTempo ?? [])

const mapaProdutos = computed(
  () => new Map((produtos.value ?? []).map((produto) => [produto.id, produto.nome]))
)
const produtosAtivos = computed(() => (produtos.value ?? []).filter((produto) => produto.ativo))

function nomeProduto(produtoId: string): string {
  return mapaProdutos.value.get(produtoId) ?? 'Produto'
}

const corBase = computed(() => loja.value?.corBase ?? '#3d2fd1')
const corAcao = computed(() => loja.value?.corAcao ?? '#ffc233')

const rotuloTipo: Record<string, string> = {
  [TIPOS_EVENTO.COMPRA]: 'Compra',
  [TIPOS_EVENTO.APLICACAO]: 'Aplicação'
}

const rotuloNatureza: Record<string, string> = {
  normal: 'Normal',
  correcao: 'Correção',
  estorno: 'Estorno'
}

/** Ciclo de destaque para a medalha grande do topo: primeiro aberto, senão o primeiro. */
const cicloDestaque = computed(
  () => plaquetas.value.find((ciclo) => ciclo.status === 'aberto') ?? plaquetas.value[0] ?? null
)

const detalhesAnimal = computed(() => {
  if (!animal.value) return []
  return [
    animal.value.especie,
    animal.value.raca,
    animal.value.porte,
    animal.value.sexo
  ].filter((valor): valor is string => Boolean(valor))
})

function formatarValor(centavos?: number): string {
  if (centavos === undefined) return ''
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Cor do marcador da linha do tempo: compra = índigo, aplicação = menta, correção/estorno = gema. */
function corMarcador(tipo: string, natureza: string): string {
  if (natureza !== 'normal') return 'bg-gema'
  return tipo === TIPOS_EVENTO.APLICACAO ? 'bg-menta' : 'bg-indigo'
}

/** Bloco grande de escolha de produto: ração em gema, demais em menta. */
function corProduto(tipo: string): string {
  return tipo === TIPOS_PRODUTO.RACAO ? 'bg-gema' : 'bg-menta'
}

/* ----- F10: registrar compra em até três toques ----- */
const registrando = ref(false)
const etapa = ref<1 | 2 | 3>(1)
const produtoEscolhido = ref<Produto | null>(null)
const dataCompra = ref(hoje)
const salvando = ref(false)
const erroReg = ref('')

const descricaoModal = computed(() => {
  switch (etapa.value) {
    case 1:
      return '1 de 3 · Toque no produto que o cliente levou.'
    case 2:
      return '2 de 3 · Confirme a data da compra.'
    default:
      return '3 de 3 · Confirme para registrar.'
  }
})

function abrirRegistro() {
  etapa.value = 1
  produtoEscolhido.value = null
  dataCompra.value = hoje
  erroReg.value = ''
  registrando.value = true
}

function escolherProduto(produto: Produto) {
  produtoEscolhido.value = produto
  etapa.value = 2
}

function voltarEtapa() {
  if (etapa.value === 1) {
    registrando.value = false
    return
  }
  etapa.value = (etapa.value - 1) as 1 | 2
}

async function confirmarCompra() {
  if (!produtoEscolhido.value) return
  salvando.value = true
  erroReg.value = ''
  try {
    await api.registrarEvento(
      {
        animalId: id,
        produtoId: produtoEscolhido.value.id,
        tipo: TIPOS_EVENTO.COMPRA,
        data: dataCompra.value
      },
      crypto.randomUUID()
    )
    registrando.value = false
    await refresh()
  } catch (erro) {
    erroReg.value =
      erro instanceof ErroApi ? erro.message : 'Não foi possível registrar a compra.'
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <NuxtLink
      to="/tutores"
      class="inline-flex min-h-[44px] w-fit items-center gap-1 font-texto text-sm font-semibold text-tinta hover:text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
    >
      ← Tutores
    </NuxtLink>

    <EstadoBicho v-if="error" tom="erro" titulo="Não foi possível carregar a ficha">
      {{ error.message }}
    </EstadoBicho>

    <EstadoBicho v-else-if="pending" tom="carregando" titulo="Carregando a ficha…" />

    <template v-else-if="animal && tutor">
      <!-- Cabeçalho-ficha: dados em bloco cheio + medalha grande ao lado. -->
      <header class="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div class="min-w-0 flex-1 rounded-plaqueta border-2 border-tinta bg-indigo p-5 text-giz">
          <h1 class="font-titulo text-3xl font-bold tracking-tight text-giz">{{ animal.nome }}</h1>
          <p class="mt-2 font-texto text-sm text-giz/80">Tutor: {{ tutor.nome }}</p>
          <p class="font-texto text-sm text-giz/80">{{ tutor.telefone }}</p>
          <p v-if="detalhesAnimal.length" class="mt-1 font-texto text-sm capitalize text-giz/70">
            {{ detalhesAnimal.join(' · ') }}
          </p>
          <p v-if="animal.nascimento" class="font-texto text-sm text-giz/70">
            Nascimento: {{ formatarDataCompleta(animal.nascimento) }}
          </p>
          <div class="mt-4">
            <Botao variante="secundario" @click="abrirRegistro">Registrar compra</Botao>
          </div>
        </div>

        <Plaqueta
          class="mx-auto shrink-0"
          tamanho="lg"
          :nome="animal.nome"
          :especie="animal.especie"
          :estado="cicloDestaque ? estadoPlaqueta(cicloDestaque.dataContato, hoje) : 'em_dia'"
          :progresso="cicloDestaque?.progresso ?? 0"
          :produto="cicloDestaque ? nomeProduto(cicloDestaque.produtoId) : undefined"
          :data-contato="cicloDestaque ? formatarDataCompleta(cicloDestaque.dataContato) : undefined"
          :cor-base="corBase"
          :cor-acao="corAcao"
        />
      </header>

      <!-- Plaquetas por produto -->
      <section class="flex flex-col gap-3">
        <h2 class="font-titulo text-lg font-semibold">Plaquetas</h2>

        <EstadoBicho
          v-if="plaquetas.length === 0"
          especie="coelho"
          tom="vazio"
          titulo="Nenhum ciclo ainda"
        >
          Registre a primeira compra para o sistema começar a acompanhar este animal.
        </EstadoBicho>

        <ul
          v-else
          class="grid grid-cols-1 justify-items-center gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <li v-for="ciclo in plaquetas" :key="ciclo.id" class="flex flex-col items-center">
            <Plaqueta
              tamanho="md"
              :nome="animal.nome"
              :especie="animal.especie"
              :estado="estadoPlaqueta(ciclo.dataContato, hoje)"
              :progresso="ciclo.progresso"
              :produto="nomeProduto(ciclo.produtoId)"
              :data-contato="formatarDataCompleta(ciclo.dataContato)"
              :cor-base="corBase"
              :cor-acao="corAcao"
            >
              <template #rodape>
                <Selo
                  class="mt-2"
                  :estado="ciclo.status === 'aberto' ? 'em_dia' : 'neutro'"
                  :texto="ciclo.status === 'aberto' ? 'Aguardando' : 'Encerrado'"
                />
              </template>
            </Plaqueta>
          </li>
        </ul>
      </section>

      <!-- Linha do tempo do cuidado: trilho vertical com marcadores coloridos. -->
      <section class="flex flex-col gap-3">
        <h2 class="font-titulo text-lg font-semibold">Linha do tempo</h2>

        <EstadoBicho v-if="linhaDoTempo.length === 0" tom="vazio" titulo="Sem histórico">
          As compras e aplicações deste animal aparecem aqui.
        </EstadoBicho>

        <ol v-else class="flex flex-col gap-5 border-l-2 border-tinta pl-6">
          <li v-for="evento in linhaDoTempo" :key="evento.id" class="relative">
            <span
              class="absolute -left-8 top-1 h-3.5 w-3.5 rounded-pilula border-2 border-tinta"
              :class="corMarcador(evento.tipo, evento.natureza)"
              aria-hidden="true"
            />
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="font-texto text-sm font-semibold text-tinta/70">
                  {{ formatarDataCompleta(evento.data) }}
                </p>
                <p class="font-titulo font-semibold">
                  {{ rotuloTipo[evento.tipo] }} · {{ nomeProduto(evento.produtoId) }}
                </p>
                <p class="font-texto text-sm text-tinta/70">
                  <span v-if="evento.quantidade">Qtd {{ evento.quantidade }}</span>
                  <span v-if="evento.valorCentavos !== undefined">
                    <span v-if="evento.quantidade"> · </span
                    >{{ formatarValor(evento.valorCentavos) }}
                  </span>
                </p>
                <p v-if="evento.observacoes" class="font-texto text-sm text-tinta/70">
                  {{ evento.observacoes }}
                </p>
              </div>
              <Selo
                v-if="evento.natureza !== 'normal'"
                estado="neutro"
                :texto="rotuloNatureza[evento.natureza]"
              />
            </div>
          </li>
        </ol>
      </section>
    </template>

    <!-- F10: registrar compra em até três toques -->
    <Modal
      :aberto="registrando"
      titulo="Registrar compra"
      :descricao="descricaoModal"
      @fechar="registrando = false"
    >
      <Aviso v-if="erroReg" tipo="erro" class="mb-3">{{ erroReg }}</Aviso>

      <template v-if="etapa === 1">
        <p v-if="carregandoProdutos" class="font-texto text-sm text-tinta/60">
          Carregando produtos…
        </p>
        <Aviso
          v-else-if="erroProdutos"
          tipo="erro"
          titulo="Não foi possível carregar os produtos"
        >
          {{ erroProdutos.message }}
        </Aviso>
        <Aviso
          v-else-if="produtosAtivos.length === 0"
          tipo="info"
          titulo="Nenhum produto ativo"
        >
          Cadastre um produto para registrar compras.
        </Aviso>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="produto in produtosAtivos" :key="produto.id">
            <button
              type="button"
              class="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-plaqueta border-2 border-tinta px-4 py-3 text-left font-texto text-tinta transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 focus-visible:ring-offset-giz active:translate-x-[2px] active:translate-y-[2px]"
              :class="corProduto(produto.tipo)"
              @click="escolherProduto(produto)"
            >
              <span class="font-titulo font-semibold">{{ produto.nome }}</span>
              <span class="text-sm text-tinta/70">volta a cada {{ produto.duracaoDias }} dias</span>
            </button>
          </li>
        </ul>
      </template>

      <Campo
        v-else-if="etapa === 2"
        v-model="dataCompra"
        rotulo="Data da compra"
        tipo="date"
        obrigatorio
      />

      <div v-else class="flex flex-col gap-2">
        <p class="font-texto text-sm text-tinta">
          <span class="font-semibold">{{ produtoEscolhido?.nome }}</span>
          para <span class="font-semibold">{{ animal?.nome }}</span>
          em {{ formatarDataCompleta(dataCompra) }}.
        </p>
        <p class="font-texto text-sm text-tinta/60">
          Isso encerra o ciclo anterior e recalcula quando este cliente deve ser chamado de volta.
        </p>
      </div>

      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvando" @click="voltarEtapa">
          {{ etapa === 1 ? 'Cancelar' : 'Voltar' }}
        </Botao>
        <Botao v-if="etapa === 2" :desabilitado="!dataCompra" @click="etapa = 3">
          Continuar
        </Botao>
        <Botao v-else-if="etapa === 3" :carregando="salvando" @click="confirmarCompra">
          Confirmar compra
        </Botao>
      </template>
    </Modal>
  </div>
</template>
