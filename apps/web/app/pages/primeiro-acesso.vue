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
const corBase = ref(loja.value?.corBase ?? '#12382b')
const corAcao = ref(loja.value?.corAcao ?? '#c8f04b')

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
    <header class="flex flex-col gap-1">
      <p class="font-texto text-xs uppercase tracking-wide text-tinta/70">
        Primeiro acesso — passo {{ passo }} de {{ TOTAL_PASSOS }}
      </p>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">{{ tituloAtual }}</h1>
    </header>

    <!-- Trilho de passos: número + rótulo, com estado sempre descrito em texto. -->
    <ol class="flex flex-wrap gap-x-3 gap-y-2 font-texto" aria-label="Etapas do primeiro acesso">
      <li
        v-for="(titulo, indice) in titulos"
        :key="titulo"
        class="flex items-center gap-2"
        :aria-current="indice + 1 === passo ? 'step' : undefined"
      >
        <span
          class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta font-titulo text-sm font-bold"
          :class="
            indice + 1 === passo
              ? 'bg-indigo text-giz'
              : indice + 1 < passo
                ? 'bg-menta text-tinta'
                : 'bg-giz text-tinta/60'
          "
          aria-hidden="true"
        >
          {{ indice + 1 }}
        </span>
        <span
          class="font-texto text-xs font-semibold"
          :class="indice + 1 > passo ? 'text-tinta/60' : 'text-tinta'"
        >
          {{ titulo }}
        </span>
        <span class="sr-only">
          (
          {{ indice + 1 === passo ? 'passo atual' : indice + 1 < passo ? 'passo concluído' : 'passo a fazer' }}
          )
        </span>
      </li>
    </ol>

    <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível continuar">
      {{ erroGeral }}
    </Aviso>

    <!-- Passo 1: nome da loja -->
    <section
      v-if="passo === 1"
      class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-giz p-5"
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
      <div class="flex flex-col gap-5 rounded-plaqueta border-2 border-tinta bg-giz p-5">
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
            class="min-h-[44px] w-full cursor-pointer rounded-plaqueta border-2 border-tinta bg-giz px-3 py-2 font-texto text-sm text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo disabled:cursor-not-allowed disabled:opacity-60"
            @change="aoEscolherLogo"
          />
          <p v-if="erros.logo" class="text-sm font-semibold text-coral">{{ erros.logo }}</p>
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
              class="h-11 w-full cursor-pointer rounded-plaqueta border-2 border-tinta bg-giz p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            />
            <p class="font-texto text-xs text-tinta/60">{{ corBase }}</p>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="cor-acao" class="font-texto text-sm font-medium text-tinta">
              Cor de ação
            </label>
            <input
              id="cor-acao"
              v-model="corAcao"
              type="color"
              class="h-11 w-full cursor-pointer rounded-plaqueta border-2 border-tinta bg-giz p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            />
            <p class="font-texto text-xs text-tinta/60">{{ corAcao }}</p>
          </div>
        </div>

        <div class="flex justify-between gap-2">
          <Botao variante="fantasma" :desabilitado="salvando" @click="voltar">Voltar</Botao>
          <Botao :carregando="salvando" @click="salvarLogoECores">Continuar</Botao>
        </div>
      </div>

      <!-- Prévia ao vivo: varal de plaquetas nas cores escolhidas, sobre fundo neutro. -->
      <aside class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-menta p-5">
        <div class="flex flex-col gap-0.5">
          <p class="font-titulo text-sm font-semibold text-tinta">Prévia ao vivo</p>
          <p class="font-texto text-xs text-tinta">
            É assim que as plaquetas da sua loja vão aparecer.
          </p>
        </div>

        <div class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-giz p-4">
          <div class="flex flex-wrap items-center gap-3">
            <img
              v-if="previaLogo"
              :src="previaLogo"
              alt="Logo da loja"
              class="h-12 w-12 shrink-0 rounded-plaqueta border-2 border-tinta bg-giz object-contain p-1"
            />
            <span
              class="inline-flex items-center gap-2 rounded-pilula border-2 border-tinta bg-giz px-3 py-1"
            >
              <RostoAnimal especie="" cor="#1d1442" detalhe="#1d1442" class="h-5 w-5" />
              <span class="font-titulo text-sm font-bold text-tinta">PetLembra</span>
            </span>
          </div>

          <!-- O "varal": um fio por onde as medalhas ficam penduradas. -->
          <div class="border-t-2 border-dashed border-tinta/40 pt-4">
            <div class="flex flex-wrap items-start justify-center gap-x-2 gap-y-5">
              <Plaqueta
                nome="Thor"
                especie="Cão"
                estado="chamar_hoje"
                :progresso="0.66"
                produto="Ração 15kg"
                tamanho="sm"
                :cor-base="corBase"
                :cor-acao="corAcao"
              />
              <Plaqueta
                nome="Mia"
                especie="Gato"
                estado="em_dia"
                :progresso="1"
                tamanho="sm"
                :cor-base="corBase"
                :cor-acao="corAcao"
              />
              <Plaqueta
                nome="Nino"
                especie="Calopsita"
                estado="atrasado"
                :progresso="0.2"
                tamanho="sm"
                :cor-base="corBase"
                :cor-acao="corAcao"
              />
            </div>
          </div>
        </div>
      </aside>
    </section>

    <!-- Passo 3: importação -->
    <section v-else class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-gema p-5">
      <Aviso tipo="info" titulo="Importação chega em breve">
        Aqui você vai poder subir uma planilha CSV com o histórico de compras dos seus clientes. A
        importação com prévia e erro por linha será liberada em uma próxima atualização.
      </Aviso>
      <p class="font-texto text-sm text-tinta">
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
