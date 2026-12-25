<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useSessao } from '~/composables/useSessao'
import { camposDoErro, criarClienteApi, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'padrao' })

const TAMANHO_MAX_LOGO = 2 * 1024 * 1024
const FORMATOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp']

const { loja, definirLoja } = useSessao()
const config = useRuntimeConfig()
const cliente = criarClienteApi((config.public as { apiBase: string }).apiBase)

const TOTAL_PASSOS = 3
const passo = ref(1)

const nome = ref(loja.value?.nome ?? '')
const corBase = ref(loja.value?.corBase ?? '#14322b')
const corAcao = ref(loja.value?.corAcao ?? '#cfa760')

const arquivoLogo = ref<File | null>(null)
const previaLogo = ref<string | null>(loja.value?.logoUrl ?? null)
let urlTemporaria: string | null = null

const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const salvando = ref(false)

const titulos = ['Nome da loja', 'Logo e cores', 'Importar clientes']
const tituloAtual = computed(() => titulos[passo.value - 1] ?? '')

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

function tratarErro(erro: unknown, padrao: string) {
  const campos = camposDoErro(erro)
  Object.assign(erros, campos)
  if (Object.keys(campos).length === 0) {
    erroGeral.value = erro instanceof ErroApi ? erro.message : padrao
  }
}

function aoEscolherLogo(evento: Event) {
  const entrada = evento.target as HTMLInputElement
  const arquivo = entrada.files?.[0]
  erros.logo = ''
  if (!arquivo) return

  if (!FORMATOS_ACEITOS.includes(arquivo.type)) {
    erros.logo = 'Use uma imagem PNG, JPEG ou WebP.'
    entrada.value = ''
    return
  }
  if (arquivo.size > TAMANHO_MAX_LOGO) {
    erros.logo = 'O arquivo deve ter no máximo 2 MB.'
    entrada.value = ''
    return
  }

  if (urlTemporaria) URL.revokeObjectURL(urlTemporaria)
  urlTemporaria = URL.createObjectURL(arquivo)
  arquivoLogo.value = arquivo
  previaLogo.value = urlTemporaria
}

onUnmounted(() => {
  if (urlTemporaria) URL.revokeObjectURL(urlTemporaria)
})

async function salvarNome() {
  erroGeral.value = ''
  limparErros()
  if (!nome.value.trim()) {
    erros.nome = 'Informe o nome da loja.'
    return
  }

  salvando.value = true
  try {
    const atualizada = await cliente.atualizarLoja({ nome: nome.value.trim() })
    definirLoja(atualizada)
    passo.value = 2
  } catch (erro) {
    tratarErro(erro, 'Não foi possível salvar o nome da loja.')
  } finally {
    salvando.value = false
  }
}

async function salvarLogoECores() {
  erroGeral.value = ''
  limparErros()

  salvando.value = true
  try {
    let atualizada = await cliente.atualizarLoja({ corBase: corBase.value, corAcao: corAcao.value })
    if (arquivoLogo.value) {
      const { logoUrl } = await cliente.enviarLogo(arquivoLogo.value)
      atualizada = { ...atualizada, logoUrl }
    }
    definirLoja(atualizada)
    passo.value = 3
  } catch (erro) {
    tratarErro(erro, 'Não foi possível salvar o logo e as cores.')
  } finally {
    salvando.value = false
  }
}

function voltar() {
  erroGeral.value = ''
  limparErros()
  if (passo.value > 1) passo.value -= 1
}

function concluir() {
  return navigateTo('/')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <p class="font-texto text-xs uppercase tracking-wide text-tinta/70">
        Primeiro acesso — passo {{ passo }} de {{ TOTAL_PASSOS }}
      </p>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">{{ tituloAtual }}</h1>
    </header>

    <ol class="flex flex-wrap gap-2 font-texto text-xs">
      <li
        v-for="(titulo, indice) in titulos"
        :key="titulo"
        class="flex items-center gap-2 rounded-pilula px-3 py-1"
        :class="
          indice + 1 === passo
            ? 'bg-verde text-nevoa'
            : indice + 1 < passo
              ? 'bg-lima text-tinta'
              : 'bg-tinta/5 text-tinta/70'
        "
      >
        <span aria-hidden="true">{{ indice + 1 }}</span>
        <span>{{ titulo }}</span>
      </li>
    </ol>

    <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível continuar">
      {{ erroGeral }}
    </Aviso>

    <!-- Passo 1: nome da loja -->
    <section
      v-if="passo === 1"
      class="flex flex-col gap-4 rounded-plaqueta bg-white p-5 shadow-plq"
    >
      <Campo
        v-model="nome"
        rotulo="Nome da loja"
        autocomplete="organization"
        placeholder="Agropecuária Boa Companhia"
        obrigatorio
        :desabilitado="salvando"
        :erro="erros.nome"
      />
      <p class="font-texto text-sm text-tinta/60">
        É este nome que aparece no topo do painel para a sua equipe.
      </p>
      <div class="flex justify-end">
        <Botao :carregando="salvando" @click="salvarNome">Continuar</Botao>
      </div>
    </section>

    <!-- Passo 2: logo e cores, com prévia ao vivo -->
    <section v-else-if="passo === 2" class="grid gap-6 lg:grid-cols-[1fr_auto]">
      <div class="flex flex-col gap-4 rounded-plaqueta bg-white p-5 shadow-plq">
        <div class="flex flex-col gap-1.5">
          <label for="logo" class="font-texto text-sm font-medium text-tinta">
            Logo da loja
            <span class="text-tinta/70">(opcional)</span>
          </label>
          <input
            id="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            :disabled="salvando"
            class="min-h-[44px] w-full rounded-plaqueta border border-tinta/20 bg-white px-3 py-2 font-texto text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde disabled:cursor-not-allowed disabled:opacity-60"
            @change="aoEscolherLogo"
          />
          <p v-if="erros.logo" class="text-sm text-telha">{{ erros.logo }}</p>
          <p v-else class="text-sm text-tinta/60">PNG, JPEG ou WebP, até 2 MB.</p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label for="cor-base" class="font-texto text-sm font-medium text-tinta">
              Cor base
            </label>
            <input
              id="cor-base"
              v-model="corBase"
              type="color"
              class="h-11 w-full rounded-plaqueta border border-tinta/20 bg-white p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
            />
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="cor-acao" class="font-texto text-sm font-medium text-tinta">
              Cor de ação
            </label>
            <input
              id="cor-acao"
              v-model="corAcao"
              type="color"
              class="h-11 w-full rounded-plaqueta border border-tinta/20 bg-white p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
            />
          </div>
        </div>

        <div class="flex justify-between gap-2">
          <Botao variante="fantasma" :desabilitado="salvando" @click="voltar">Voltar</Botao>
          <Botao :carregando="salvando" @click="salvarLogoECores">Continuar</Botao>
        </div>
      </div>

      <div class="flex flex-col items-center gap-4 rounded-plaqueta bg-white p-5 shadow-plq">
        <p class="font-texto text-xs uppercase tracking-wide text-tinta/70">Prévia ao vivo</p>
        <img
          v-if="previaLogo"
          :src="previaLogo"
          alt="Logo da loja"
          class="h-16 w-16 rounded-plaqueta object-contain"
        />
        <Plaqueta
          nome="Thor"
          estado="chamar_hoje"
          :progresso="0.66"
          produto="Ração Premium 15kg"
          :cor-base="corBase"
          :cor-acao="corAcao"
        />
      </div>
    </section>

    <!-- Passo 3: importação -->
    <section v-else class="flex flex-col gap-4 rounded-plaqueta bg-white p-5 shadow-plq">
      <Aviso tipo="info" titulo="Importação chega em breve">
        Aqui você vai poder subir uma planilha CSV com o histórico de compras dos seus clientes. A
        importação com prévia e erro por linha será liberada em uma próxima atualização.
      </Aviso>
      <p class="font-texto text-sm text-tinta/60">
        Você pode concluir agora e voltar depois. Sem a importação, basta cadastrar os primeiros
        clientes e produtos pelo próprio painel.
      </p>
      <div class="flex justify-between gap-2">
        <Botao variante="fantasma" @click="voltar">Voltar</Botao>
        <Botao @click="concluir">Concluir e ir para o painel</Botao>
      </div>
    </section>
  </div>
</template>
