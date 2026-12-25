<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import RostoAnimal from '~/components/RostoAnimal.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import { useApi } from '~/composables/useApi'
import { useRegistroCompra } from '~/composables/useRegistroCompra'
import { ErroApi } from '~/lib/api/client'
import { formatarDataCompleta, hojeSaoPaulo } from '~/utils/datas'
import { TIPOS_EVENTO, type Animal, type Produto, type Tutor } from '@petlembra/shared'

/**
 * Fluxo "Registrar compra" aberto pelo botão central da navegação.
 *
 * O atendente escolhe o tutor, o animal, o produto e confirma a data. É a mesma
 * regra do registro da ficha do animal: um evento de COMPRA com data.
 */
const { aberto, fechar } = useRegistroCompra()
const api = useApi()

type Etapa = 'animal' | 'produto' | 'confirmar'
const etapa = ref<Etapa>('animal')

const termo = ref('')
const tutores = ref<Tutor[]>([])
const carregandoTutores = ref(false)
const erroTutores = ref('')
const tutorAbertoId = ref<string | null>(null)
const animais = ref<Animal[]>([])
const carregandoAnimais = ref(false)

const produtos = ref<Produto[]>([])
const carregandoProdutos = ref(false)
const erroProdutos = ref('')

const animalEscolhido = ref<Animal | null>(null)
const produtoEscolhido = ref<Produto | null>(null)
const dataCompra = ref(hojeSaoPaulo())
const salvando = ref(false)
const erro = ref('')
const concluido = ref(false)

const produtosAtivos = computed(() => produtos.value.filter((produto) => produto.ativo))

const descricao = computed(() => {
  switch (etapa.value) {
    case 'produto':
      return `Produto para ${animalEscolhido.value?.nome ?? 'o animal'}.`
    case 'confirmar':
      return 'Confirme a data e finalize.'
    default:
      return 'Primeiro, escolha o animal.'
  }
})

async function buscarTutores() {
  carregandoTutores.value = true
  erroTutores.value = ''
  try {
    const resposta = await api.listarTutores({ pagina: 1, termo: termo.value.trim() || undefined })
    tutores.value = resposta.itens
  } catch (e) {
    erroTutores.value = e instanceof ErroApi ? e.message : 'Não foi possível carregar os tutores.'
  } finally {
    carregandoTutores.value = false
  }
}

async function alternarTutor(tutor: Tutor) {
  if (tutorAbertoId.value === tutor.id) {
    tutorAbertoId.value = null
    return
  }
  tutorAbertoId.value = tutor.id
  animais.value = []
  carregandoAnimais.value = true
  try {
    animais.value = await api.listarAnimais({ tutorId: tutor.id })
  } catch (e) {
    erroTutores.value = e instanceof ErroApi ? e.message : 'Não foi possível carregar os animais.'
  } finally {
    carregandoAnimais.value = false
  }
}

async function carregarProdutos() {
  carregandoProdutos.value = true
  erroProdutos.value = ''
  try {
    produtos.value = await api.listarProdutos()
  } catch (e) {
    erroProdutos.value = e instanceof ErroApi ? e.message : 'Não foi possível carregar os produtos.'
  } finally {
    carregandoProdutos.value = false
  }
}

function escolherAnimal(animal: Animal) {
  animalEscolhido.value = animal
  etapa.value = 'produto'
  if (produtos.value.length === 0) void carregarProdutos()
}

function escolherProduto(produto: Produto) {
  produtoEscolhido.value = produto
  dataCompra.value = hojeSaoPaulo()
  etapa.value = 'confirmar'
}

function voltar() {
  erro.value = ''
  if (etapa.value === 'produto') {
    etapa.value = 'animal'
  } else if (etapa.value === 'confirmar') {
    etapa.value = 'produto'
  }
}

function reiniciar() {
  etapa.value = 'animal'
  termo.value = ''
  tutores.value = []
  tutorAbertoId.value = null
  animais.value = []
  produtos.value = []
  animalEscolhido.value = null
  produtoEscolhido.value = null
  dataCompra.value = hojeSaoPaulo()
  erro.value = ''
  concluido.value = false
}

function fecharTudo() {
  fechar()
  reiniciar()
}

async function confirmar() {
  if (!animalEscolhido.value || !produtoEscolhido.value) return
  salvando.value = true
  erro.value = ''
  try {
    await api.registrarEvento(
      {
        animalId: animalEscolhido.value.id,
        produtoId: produtoEscolhido.value.id,
        tipo: TIPOS_EVENTO.COMPRA,
        data: dataCompra.value
      },
      crypto.randomUUID()
    )
    concluido.value = true
  } catch (e) {
    erro.value = e instanceof ErroApi ? e.message : 'Não foi possível registrar a compra.'
  } finally {
    salvando.value = false
  }
}

// Ao abrir, carrega a primeira página de tutores.
watch(aberto, (estaAberto) => {
  if (estaAberto) {
    buscarTutores()
  }
})
</script>

<template>
  <Modal
    :aberto="aberto"
    titulo="Registrar compra"
    :descricao="descricao"
    @fechar="fecharTudo"
  >
    <Aviso v-if="erro" tipo="erro" class="mb-3">{{ erro }}</Aviso>

    <!-- Sucesso -->
    <div v-if="concluido" class="flex flex-col items-center gap-3 py-2 text-center">
      <span
        class="grid h-16 w-16 place-items-center rounded-pilula border-2 border-tinta bg-menta text-tinta"
      >
        <svg viewBox="0 0 24 24" class="h-8 w-8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m5 12 5 5 9-11" />
        </svg>
      </span>
      <p class="font-titulo text-lg font-semibold">Compra registrada</p>
      <p class="font-texto text-sm text-tinta/70">
        Pronto! Vamos acompanhar quando chamar esta pessoa de volta.
      </p>
    </div>

    <!-- Etapa 1: escolher o animal -->
    <div v-else-if="etapa === 'animal'" class="flex flex-col gap-3">
      <form class="flex items-end gap-2" @submit.prevent="buscarTutores">
        <div class="min-w-0 flex-1">
          <Campo
            v-model="termo"
            rotulo="Buscar tutor"
            inputmode="search"
            placeholder="Nome ou telefone"
          />
        </div>
        <Botao tipo="submit" variante="secundario">Buscar</Botao>
      </form>

      <p v-if="carregandoTutores" class="font-texto text-sm text-tinta/60">Carregando tutores…</p>
      <Aviso v-else-if="erroTutores" tipo="erro">{{ erroTutores }}</Aviso>
      <Aviso v-else-if="tutores.length === 0" tipo="info" titulo="Nenhum tutor encontrado">
        Cadastre o tutor em Tutores antes de registrar a compra.
      </Aviso>

      <ul v-else class="flex flex-col gap-2">
        <li v-for="tutor in tutores" :key="tutor.id">
          <button
            type="button"
            class="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-plaqueta border-2 border-tinta bg-giz px-4 py-3 text-left font-texto transition-colors hover:bg-gema/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            :aria-expanded="tutorAbertoId === tutor.id"
            @click="alternarTutor(tutor)"
          >
            <span class="min-w-0">
              <span class="block truncate font-titulo font-semibold">{{ tutor.nome }}</span>
              <span class="block text-sm text-tinta/60">{{ tutor.telefone }}</span>
            </span>
            <span class="font-texto text-sm text-tinta/60">
              {{ tutorAbertoId === tutor.id ? 'Ocultar' : 'Escolher animal' }}
            </span>
          </button>

          <div v-if="tutorAbertoId === tutor.id" class="mt-1 flex flex-col gap-1.5 pl-2">
            <p v-if="carregandoAnimais" class="font-texto text-sm text-tinta/60">
              Carregando animais…
            </p>
            <ul v-else-if="animais.length > 0" class="flex flex-col gap-1.5">
              <li v-for="animal in animais" :key="animal.id">
                <button
                  type="button"
                  class="flex min-h-[52px] w-full items-center gap-3 rounded-plaqueta border-2 border-tinta bg-giz px-3 py-2 text-left font-texto transition-colors hover:bg-menta/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
                  @click="escolherAnimal(animal)"
                >
                  <span class="h-9 w-9 shrink-0 rounded-pilula border-2 border-tinta bg-indigo">
                    <RostoAnimal :especie="animal.especie" class="h-full w-full" />
                  </span>
                  <span class="min-w-0">
                    <span class="block truncate font-titulo font-semibold">{{ animal.nome }}</span>
                    <span v-if="animal.especie" class="block text-sm capitalize text-tinta/60">
                      {{ animal.especie }}
                    </span>
                  </span>
                </button>
              </li>
            </ul>
            <p v-else class="font-texto text-sm text-tinta/60">
              Este tutor ainda não tem animais.
            </p>
          </div>
        </li>
      </ul>
    </div>

    <!-- Etapa 2: escolher o produto -->
    <div v-else-if="etapa === 'produto'" class="flex flex-col gap-3">
      <p class="font-texto text-sm text-tinta/70">
        Animal: <span class="font-titulo font-semibold">{{ animalEscolhido?.nome }}</span>
      </p>

      <p v-if="carregandoProdutos" class="font-texto text-sm text-tinta/60">Carregando produtos…</p>
      <Aviso v-else-if="erroProdutos" tipo="erro">{{ erroProdutos }}</Aviso>
      <Aviso
        v-else-if="produtosAtivos.length === 0"
        tipo="info"
        titulo="Nenhum produto ativo"
      >
        Cadastre um produto em Produtos para registrar compras.
      </Aviso>

      <ul v-else class="flex flex-col gap-2">
        <li v-for="produto in produtosAtivos" :key="produto.id">
          <button
            type="button"
            class="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-plaqueta border-2 border-tinta bg-giz px-4 py-3 text-left font-texto transition-colors hover:bg-gema/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            @click="escolherProduto(produto)"
          >
            <span class="font-medium">{{ produto.nome }}</span>
            <span class="text-sm text-tinta/60">volta a cada {{ produto.duracaoDias }} dias</span>
          </button>
        </li>
      </ul>
    </div>

    <!-- Etapa 3: data e confirmação -->
    <div v-else class="flex flex-col gap-4">
      <div class="rounded-plaqueta border-2 border-tinta bg-gema p-4 text-tinta">
        <p class="font-titulo text-base font-semibold">
          {{ produtoEscolhido?.nome }} para {{ animalEscolhido?.nome }}
        </p>
        <p class="font-texto text-sm">
          Compra em {{ formatarDataCompleta(dataCompra) }}. Isso encerra o ciclo anterior e
          recalcula quando esta pessoa deve ser chamada de volta.
        </p>
      </div>

      <Campo v-model="dataCompra" rotulo="Data da compra" tipo="date" obrigatorio />
    </div>

    <template #acoes>
      <Botao v-if="concluido" largura-total @click="fecharTudo">Fechar</Botao>
      <template v-else>
        <Botao variante="fantasma" :desabilitado="salvando" @click="etapa === 'animal' ? fecharTudo() : voltar()">
          {{ etapa === 'animal' ? 'Cancelar' : 'Voltar' }}
        </Botao>
        <Botao
          v-if="etapa === 'confirmar'"
          :carregando="salvando"
          :desabilitado="!dataCompra"
          @click="confirmar"
        >
          Confirmar compra
        </Botao>
      </template>
    </template>
  </Modal>
</template>
