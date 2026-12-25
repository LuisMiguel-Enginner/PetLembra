<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { camposDoErro, ErroApi } from '~/lib/api/client'
import { TIPOS_PRODUTO, type Produto } from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const api = useApi()

const { data, pending, error, refresh } = await useAsyncData('produtos', () => api.listarProdutos())
const produtos = computed(() => data.value ?? [])

const rotuloTipo: Record<string, string> = {
  [TIPOS_PRODUTO.RACAO]: 'Ração',
  [TIPOS_PRODUTO.PADRAO]: 'Padrão'
}

/* ----- Formulário (painel lateral no computador, tela cheia no celular) ----- */
const aberto = ref(false)
const editandoId = ref<string | null>(null)
const salvando = ref(false)
const erroGeral = ref('')
const erros = reactive<Record<string, string>>({})
const form = reactive({ nome: '', tipo: TIPOS_PRODUTO.PADRAO as string, duracaoDias: '30', ativo: true })

const tituloModal = computed(() => (editandoId.value ? 'Editar produto' : 'Novo produto'))

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
  erroGeral.value = ''
}

function abrirNovo() {
  editandoId.value = null
  form.nome = ''
  form.tipo = TIPOS_PRODUTO.PADRAO
  form.duracaoDias = '30'
  form.ativo = true
  limparErros()
  aberto.value = true
}

function abrirEdicao(produto: Produto) {
  editandoId.value = produto.id
  form.nome = produto.nome
  form.tipo = produto.tipo
  form.duracaoDias = String(produto.duracaoDias)
  form.ativo = produto.ativo
  limparErros()
  aberto.value = true
}

async function salvar() {
  limparErros()
  const duracao = Number(form.duracaoDias)
  if (!Number.isInteger(duracao)) {
    erros.duracaoDias = 'Informe a duração em dias (número inteiro).'
    return
  }

  salvando.value = true
  try {
    if (editandoId.value) {
      await api.atualizarProduto(editandoId.value, {
        nome: form.nome.trim(),
        tipo: form.tipo as Produto['tipo'],
        duracaoDias: duracao,
        ativo: form.ativo
      })
    } else {
      await api.criarProduto({
        nome: form.nome.trim(),
        tipo: form.tipo as Produto['tipo'],
        duracaoDias: duracao
      })
    }
    aberto.value = false
    await refresh()
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível salvar o produto.'
    }
  } finally {
    salvando.value = false
  }
}

async function alternarAtivo(produto: Produto) {
  await api.atualizarProduto(produto.id, { ativo: !produto.ativo })
  await refresh()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-titulo text-3xl font-bold tracking-tight">Produtos</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">
          Os produtos que definem quando cada cliente volta.
        </p>
      </div>
      <Botao @click="abrirNovo">Novo produto</Botao>
    </header>

    <!-- Faixa do conceito: registrar a compra de um cliente em três toques. -->
    <aside
      class="rounded-plaqueta border-2 border-tinta bg-indigo p-4 text-giz"
      aria-label="Como registrar uma compra"
    >
      <p class="font-titulo text-lg font-semibold">Registrar a compra leva três toques</p>
      <p class="mt-1 font-texto text-sm font-medium text-giz/80">
        Escolher o produto → confirmar a data → confirmar.
      </p>
    </aside>

    <EstadoBicho v-if="error" tom="erro" titulo="Não foi possível carregar os produtos">
      {{ error.message }}
    </EstadoBicho>

    <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando produtos…" />

    <EstadoBicho
      v-else-if="produtos.length === 0"
      especie="bovino"
      tom="vazio"
      titulo="Nenhum produto cadastrado"
    >
      Cadastre a ração e os produtos de manutenção para o sistema calcular quando chamar de volta.
    </EstadoBicho>

    <section v-else aria-labelledby="prateleira-titulo" class="flex flex-col gap-3">
      <h2 id="prateleira-titulo" class="sr-only">Prateleira de produtos</h2>
      <ul class="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="produto in produtos" :key="produto.id" class="flex flex-col">
          <article
            class="flex flex-1 flex-col gap-2 rounded-plaqueta border-2 border-tinta p-4 text-tinta"
            :class="produto.tipo === TIPOS_PRODUTO.RACAO ? 'bg-gema' : 'bg-menta'"
          >
            <div class="flex flex-wrap items-start justify-between gap-2">
              <h3 class="min-w-0 break-words font-titulo text-lg font-semibold">
                {{ produto.nome }}
              </h3>
              <Selo
                :estado="produto.ativo ? 'em_dia' : 'neutro'"
                :texto="produto.ativo ? 'Ativo' : 'Inativo'"
              />
            </div>

            <p class="font-texto text-sm font-semibold">{{ rotuloTipo[produto.tipo] }}</p>

            <p class="font-titulo text-2xl font-bold leading-tight">
              volta a cada {{ produto.duracaoDias }} dias
            </p>

            <div class="mt-auto flex flex-wrap items-center gap-2 pt-2">
              <Botao variante="fantasma" @click="alternarAtivo(produto)">
                {{ produto.ativo ? 'Desativar' : 'Ativar' }}
              </Botao>
              <Botao variante="fantasma" @click="abrirEdicao(produto)">Editar</Botao>
            </div>
          </article>
          <div class="mt-2 h-1.5 rounded-pilula bg-tinta" aria-hidden="true" />
        </li>
      </ul>
    </section>

    <Modal
      :aberto="aberto"
      :titulo="tituloModal"
      descricao="A duração é o tempo que o cliente leva para voltar a comprar."
      @fechar="aberto = false"
    >
      <Aviso v-if="erroGeral" tipo="erro" class="mb-3">{{ erroGeral }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="salvar">
        <Campo v-model="form.nome" rotulo="Nome" obrigatorio :erro="erros.nome" />

        <div class="flex flex-col gap-1.5">
          <label for="produto-tipo" class="font-texto text-sm font-medium text-tinta">Tipo</label>
          <select
            id="produto-tipo"
            v-model="form.tipo"
            class="min-h-[44px] rounded-plaqueta border-2 border-tinta/30 bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          >
            <option :value="TIPOS_PRODUTO.RACAO">Ração</option>
            <option :value="TIPOS_PRODUTO.PADRAO">Padrão</option>
          </select>
          <p class="font-texto text-sm text-tinta/60">
            Ração aprende o ritmo do cliente a partir da 2ª compra; Padrão usa sempre a duração
            informada.
          </p>
        </div>

        <Campo
          v-model="form.duracaoDias"
          rotulo="Duração (dias)"
          tipo="number"
          inputmode="numeric"
          obrigatorio
          :erro="erros.duracaoDias"
        />

        <label
          v-if="editandoId"
          class="flex min-h-[44px] items-center gap-2 font-texto text-sm text-tinta"
        >
          <input
            v-model="form.ativo"
            type="checkbox"
            class="h-5 w-5 shrink-0 rounded border-tinta/30 text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          />
          <span>Produto ativo</span>
        </label>
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvando" @click="aberto = false">Cancelar</Botao>
        <Botao :carregando="salvando" @click="salvar">Salvar produto</Botao>
      </template>
    </Modal>
  </div>
</template>
