<script setup lang="ts">
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { useSessao } from '~/composables/useSessao'
import { ErroApi } from '~/lib/api/client'
import { estadoPlaqueta, formatarDataCompleta, hojeSaoPaulo } from '~/utils/datas'
import { TIPOS_EVENTO, type Produto } from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const rota = useRoute()
const novoNome = ref('')
const aEstornar = ref('')
const erroAcao = ref('')

async function executar(acao: () => Promise<unknown>) {
  erroAcao.value = ''
  try {
    await acao()
    novoNome.value = aEstornar.value = ''
    await refresh()
  } catch (e) {
    erroAcao.value = e instanceof Error ? e.message : 'Não foi possível concluir.'
  }
}

/** Só compra normal ainda não estornada pode ser estornada. */
const podeEstornar = (evento: { id: string; natureza: string }) =>
  evento.natureza !== 'estorno' &&
  !linhaDoTempo.value.some((outro) => outro.eventoOrigemId === evento.id)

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

const corBase = computed(() => loja.value?.corBase ?? '#14322b')
const corAcao = computed(() => loja.value?.corAcao ?? '#cfa760')

const rotuloTipo: Record<string, string> = {
  [TIPOS_EVENTO.COMPRA]: 'Compra',
  [TIPOS_EVENTO.APLICACAO]: 'Aplicação'
}

const rotuloNatureza: Record<string, string> = {
  normal: 'Normal',
  correcao: 'Correção',
  estorno: 'Estorno'
}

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
    <details v-if="ficha" class="order-last">
      <summary class="min-h-[44px] cursor-pointer text-sm font-medium text-verde">Corrigir o nome do animal</summary>
      <div class="flex max-w-sm flex-col gap-2">
        <Campo v-model="novoNome" rotulo="Nome correto" />
        <Botao :desabilitado="!novoNome.trim()" @click="executar(() => api.atualizarAnimal(id, { nome: novoNome }))">Salvar nome</Botao>
        <p v-if="erroAcao" role="alert" class="text-sm text-telha">{{ erroAcao }}</p>
      </div>
    </details>
    <NuxtLink
      to="/tutores"
      class="inline-flex w-fit items-center gap-1 font-texto text-sm text-tinta/70 hover:text-verde focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
    >
      ← Tutores
    </NuxtLink>

    <Aviso v-if="error" tipo="erro" titulo="Não foi possível carregar a ficha">
      {{ error.message }}
    </Aviso>

    <p v-else-if="pending" class="font-texto text-sm text-tinta/60">Carregando a ficha…</p>

    <template v-else-if="animal && tutor">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <h1 class="font-titulo text-3xl font-bold tracking-tight">{{ animal.nome }}</h1>
          <p class="mt-1 font-texto text-sm text-tinta/70">Tutor: {{ tutor.nome }}</p>
          <p class="font-texto text-sm text-tinta/60">{{ tutor.telefone }}</p>
          <p v-if="detalhesAnimal.length" class="mt-1 font-texto text-sm capitalize text-tinta/60">
            {{ detalhesAnimal.join(' · ') }}
          </p>
          <p v-if="animal.nascimento" class="font-texto text-sm text-tinta/60">
            Nascimento: {{ formatarDataCompleta(animal.nascimento) }}
          </p>
        </div>
        <Botao @click="abrirRegistro">Registrar compra</Botao>
      </header>

      <!-- Plaquetas por produto -->
      <section class="flex flex-col gap-3">
        <h2 class="font-titulo text-lg font-semibold">Plaquetas</h2>

        <Aviso v-if="plaquetas.length === 0" tipo="info" titulo="Nenhum ciclo ainda">
          Registre a primeira compra para o sistema começar a acompanhar este animal.
        </Aviso>

        <ul v-else class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <li
            v-for="ciclo in plaquetas"
            :key="ciclo.id"
            class="flex flex-col items-center rounded-plaqueta bg-white p-4 text-center shadow-plq"
          >
            <Plaqueta
              :nome="animal.nome"
              :estado="estadoPlaqueta(ciclo.dataContato, hoje)"
              :progresso="ciclo.progresso"
              :produto="nomeProduto(ciclo.produtoId)"
              :data-contato="formatarDataCompleta(ciclo.dataContato)"
              :cor-base="corBase"
              :cor-acao="corAcao"
              tamanho="sm"
            />
            <Selo
              class="mt-2"
              :estado="ciclo.status === 'aberto' ? 'em_dia' : 'neutro'"
              :texto="ciclo.status === 'aberto' ? 'Aguardando' : 'Encerrado'"
            />
          </li>
        </ul>
      </section>

      <!-- Linha do tempo do cuidado -->
      <section class="flex flex-col gap-3">
        <h2 class="font-titulo text-lg font-semibold">Linha do tempo</h2>

        <Aviso v-if="linhaDoTempo.length === 0" tipo="info" titulo="Sem histórico">
          As compras e aplicações deste animal aparecem aqui.
        </Aviso>

        <ul v-else class="flex flex-col gap-2 rounded-plaqueta bg-white p-4 shadow-plq">
          <li
            v-for="evento in linhaDoTempo"
            :key="evento.id"
            class="flex flex-wrap items-start justify-between gap-3 border-b border-tinta/10 pb-2 last:border-0 last:pb-0"
          >
            <div class="min-w-0">
              <p class="font-texto text-sm text-tinta/60">
                {{ formatarDataCompleta(evento.data) }}
              </p>
              <p class="font-titulo font-semibold">
                {{ rotuloTipo[evento.tipo] }} · {{ nomeProduto(evento.produtoId) }}
              </p>
              <p class="font-texto text-sm text-tinta/60">
                <span v-if="evento.quantidade">Qtd {{ evento.quantidade }}</span>
                <span v-if="evento.valorCentavos !== undefined">
                  <span v-if="evento.quantidade"> · </span>{{ formatarValor(evento.valorCentavos) }}
                </span>
              </p>
              <p v-if="evento.observacoes" class="font-texto text-sm text-tinta/70">
                {{ evento.observacoes }}
              </p>
            </div>
            <Botao
              v-if="podeEstornar(evento)"
              :variante="aEstornar === evento.id ? 'perigo' : 'fantasma'"
              @click="
                aEstornar === evento.id
                  ? executar(() => api.estornarEvento({ eventoOrigemId: evento.id }))
                  : (aEstornar = evento.id)
              "
            >
              {{ aEstornar === evento.id ? 'Confirmar estorno' : 'Estornar' }}
            </Botao>
            <Selo
              v-if="evento.natureza !== 'normal'"
              estado="neutro"
              :texto="rotuloNatureza[evento.natureza]"
            />
          </li>
        </ul>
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
              class="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-plaqueta border border-tinta/15 bg-white px-4 py-3 text-left font-texto transition-colors hover:border-verde focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
              @click="escolherProduto(produto)"
            >
              <span class="font-medium">{{ produto.nome }}</span>
              <span class="text-sm text-tinta/60">volta a cada {{ produto.duracaoDias }} dias</span>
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
