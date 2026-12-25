<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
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

    <Aviso v-if="error" tipo="erro" titulo="Não foi possível carregar os produtos">
      {{ error.message }}
    </Aviso>

    <p v-if="pending" class="font-texto text-sm text-tinta/60">Carregando produtos…</p>

    <Aviso v-else-if="produtos.length === 0" tipo="info" titulo="Nenhum produto cadastrado">
      Cadastre a ração e os produtos de manutenção para o sistema calcular quando chamar de volta.
    </Aviso>

    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="produto in produtos"
        :key="produto.id"
        class="flex flex-wrap items-center justify-between gap-3 rounded-plaqueta bg-white p-4 shadow-plq"
      >
        <div class="min-w-0">
          <p class="font-titulo text-lg font-semibold">{{ produto.nome }}</p>
          <p class="font-texto text-sm text-tinta/70">
            {{ rotuloTipo[produto.tipo] }} · volta a cada {{ produto.duracaoDias }} dias
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <Selo
            :estado="produto.ativo ? 'em_dia' : 'neutro'"
            :texto="produto.ativo ? 'Ativo' : 'Inativo'"
          />
          <Botao variante="fantasma" @click="alternarAtivo(produto)">
            {{ produto.ativo ? 'Desativar' : 'Ativar' }}
          </Botao>
          <Botao variante="fantasma" @click="abrirEdicao(produto)">Editar</Botao>
        </div>
      </li>
    </ul>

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
            class="min-h-[44px] rounded-plaqueta border border-tinta/20 bg-white px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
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
            class="h-5 w-5 shrink-0 rounded border-tinta/30 text-verde focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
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
