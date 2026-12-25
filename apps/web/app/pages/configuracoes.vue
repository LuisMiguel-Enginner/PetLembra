<script setup lang="ts">
import { computed, reactive, ref, watchEffect } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Modal from '~/components/ui/Modal.vue'
import { useApi } from '~/composables/useApi'
import { useSessao } from '~/composables/useSessao'
import { camposDoErro, ErroApi } from '~/lib/api/client'
import {
  CANAIS_MENSAGEM,
  PERFIS,
  type CanalMensagem,
  type CriarConvite,
  type ModeloMensagem
} from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const api = useApi()
const { usuario, loja, definirLoja } = useSessao()

const ehDono = computed(() => usuario.value?.perfil === PERFIS.DONO)

/* ----- Dados da loja e identidade ----- */
const formLoja = reactive({
  nome: '',
  cnpj: '',
  telefone: '',
  email: '',
  antecedenciaDias: '3',
  corBase: '#3d2fd1',
  corAcao: '#ffc233'
})
const errosLoja = reactive<Record<string, string>>({})
const salvandoLoja = ref(false)
const avisoLoja = ref('')

watchEffect(() => {
  const atual = loja.value
  if (!atual) return
  formLoja.nome = atual.nome
  formLoja.cnpj = atual.cnpj ?? ''
  formLoja.telefone = atual.telefone ?? ''
  formLoja.email = atual.email ?? ''
  formLoja.antecedenciaDias = String(atual.antecedenciaDias)
  formLoja.corBase = atual.corBase
  formLoja.corAcao = atual.corAcao
})

function limpar(mapa: Record<string, string>) {
  for (const chave of Object.keys(mapa)) delete mapa[chave]
}

async function salvarLoja() {
  limpar(errosLoja)
  avisoLoja.value = ''
  salvandoLoja.value = true
  try {
    const atualizada = await api.atualizarLoja({
      nome: formLoja.nome.trim(),
      cnpj: formLoja.cnpj.trim() || undefined,
      telefone: formLoja.telefone.trim() || undefined,
      email: formLoja.email.trim() || undefined,
      antecedenciaDias: Number(formLoja.antecedenciaDias),
      corBase: formLoja.corBase,
      corAcao: formLoja.corAcao
    })
    definirLoja(atualizada)
    avisoLoja.value = 'Dados da loja salvos.'
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(errosLoja, campos)
    if (Object.keys(campos).length === 0) {
      avisoLoja.value = erro instanceof ErroApi ? erro.message : 'Não foi possível salvar.'
    }
  } finally {
    salvandoLoja.value = false
  }
}

/* ----- Logo ----- */
const enviandoLogo = ref(false)
const erroLogo = ref('')

async function aoEscolherLogo(evento: Event) {
  const entrada = evento.target as HTMLInputElement
  const arquivo = entrada.files?.[0]
  if (!arquivo) return
  erroLogo.value = ''
  enviandoLogo.value = true
  try {
    const { logoUrl } = await api.enviarLogo(arquivo)
    if (loja.value) definirLoja({ ...loja.value, logoUrl })
  } catch (erro) {
    erroLogo.value = erro instanceof ErroApi ? erro.message : 'Não foi possível enviar o logo.'
  } finally {
    enviandoLogo.value = false
    entrada.value = ''
  }
}

/* ----- Modelos de mensagem ----- */
const {
  data: modelos,
  pending: carregandoModelos,
  error: erroModelos,
  refresh: recarregarModelos
} = await useAsyncData('modelos', () =>
  ehDono.value ? api.listarModelos() : Promise.resolve([] as ModeloMensagem[])
)

const modeloAberto = ref(false)
const salvandoModelo = ref(false)
const erroModeloGeral = ref('')
const errosModelo = reactive<Record<string, string>>({})
const formModelo = reactive({ nome: '', canal: 'whatsapp' as CanalMensagem, corpo: '', padrao: false })

function abrirNovoModelo() {
  formModelo.nome = ''
  formModelo.canal = CANAIS_MENSAGEM.WHATSAPP
  formModelo.corpo = ''
  formModelo.padrao = false
  limpar(errosModelo)
  erroModeloGeral.value = ''
  modeloAberto.value = true
}

async function salvarModelo() {
  limpar(errosModelo)
  erroModeloGeral.value = ''
  salvandoModelo.value = true
  try {
    await api.criarModelo({
      nome: formModelo.nome.trim(),
      canal: formModelo.canal,
      corpo: formModelo.corpo.trim(),
      padrao: formModelo.padrao
    })
    modeloAberto.value = false
    await recarregarModelos()
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(errosModelo, campos)
    if (Object.keys(campos).length === 0) {
      erroModeloGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível salvar.'
    }
  } finally {
    salvandoModelo.value = false
  }
}

/* ----- Equipe e convites ----- */
const {
  data: equipe,
  pending: carregandoEquipe,
  error: erroEquipe
} = await useAsyncData('equipe', () => (ehDono.value ? api.listarEquipe() : Promise.resolve([])))
const {
  data: convites,
  pending: carregandoConvites,
  error: erroConvites,
  refresh: recarregarConvites
} = await useAsyncData('convites', () => (ehDono.value ? api.listarConvites() : Promise.resolve([])))

const conviteAberto = ref(false)
const salvandoConvite = ref(false)
const erroConviteGeral = ref('')
const errosConvite = reactive<Record<string, string>>({})
const formConvite = reactive<CriarConvite>({ email: '', perfil: PERFIS.ATENDENTE })
const linkConvite = ref('')

function abrirNovoConvite() {
  formConvite.email = ''
  formConvite.perfil = PERFIS.ATENDENTE
  limpar(errosConvite)
  erroConviteGeral.value = ''
  linkConvite.value = ''
  conviteAberto.value = true
}

async function salvarConvite() {
  limpar(errosConvite)
  erroConviteGeral.value = ''
  salvandoConvite.value = true
  try {
    const criado = await api.criarConvite({ email: formConvite.email.trim(), perfil: formConvite.perfil })
    linkConvite.value = criado.link
    await recarregarConvites()
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(errosConvite, campos)
    if (Object.keys(campos).length === 0) {
      erroConviteGeral.value = erro instanceof ErroApi ? erro.message : 'Não foi possível criar o convite.'
    }
  } finally {
    salvandoConvite.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Configurações</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Dados da loja, identidade visual, modelos de mensagem e equipe.
      </p>
    </header>

    <Aviso v-if="!ehDono" tipo="info" titulo="Acesso restrito">
      Apenas o dono da loja pode alterar as configurações.
    </Aviso>

    <template v-else>
      <!-- Dados da loja -->
      <section class="rounded-plaqueta border-2 border-tinta bg-gema p-4 text-tinta">
        <h2 class="font-titulo text-lg font-semibold">Dados da loja</h2>
        <Aviso v-if="avisoLoja" tipo="sucesso" class="mt-3">{{ avisoLoja }}</Aviso>
        <form class="mt-3 flex flex-col gap-4" @submit.prevent="salvarLoja">
          <div class="grid gap-4 sm:grid-cols-2">
            <Campo v-model="formLoja.nome" rotulo="Nome da loja" obrigatorio :erro="errosLoja.nome" />
            <Campo v-model="formLoja.cnpj" rotulo="CNPJ" :erro="errosLoja.cnpj" />
            <Campo
              v-model="formLoja.telefone"
              rotulo="Telefone"
              tipo="tel"
              inputmode="tel"
              :erro="errosLoja.telefone"
            />
            <Campo v-model="formLoja.email" rotulo="E-mail" tipo="email" :erro="errosLoja.email" />
          </div>

          <Campo
            v-model="formLoja.antecedenciaDias"
            rotulo="Antecedência para chamar (dias)"
            tipo="number"
            inputmode="numeric"
            ajuda="Com quantos dias antes do vencimento o cliente entra na fila (1 a 30)."
            :erro="errosLoja.antecedenciaDias"
          />

          <div class="grid gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="cor-base" class="font-texto text-sm font-medium text-tinta">Cor base</label>
              <input
                id="cor-base"
                v-model="formLoja.corBase"
                type="color"
                class="h-11 w-full rounded-plaqueta border-2 border-tinta/30 bg-giz px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="cor-acao" class="font-texto text-sm font-medium text-tinta">Cor de ação</label>
              <input
                id="cor-acao"
                v-model="formLoja.corAcao"
                type="color"
                class="h-11 w-full rounded-plaqueta border-2 border-tinta/30 bg-giz px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
              />
            </div>
          </div>

          <div>
            <Botao tipo="submit" :carregando="salvandoLoja">Salvar dados</Botao>
          </div>
        </form>

        <div class="mt-6 border-t-2 border-tinta/20 pt-4">
          <h3 class="font-titulo text-base font-semibold">Logo</h3>
          <p class="mt-1 font-texto text-sm text-tinta/60">PNG, JPEG ou WebP, até 2 MB.</p>
          <Aviso v-if="erroLogo" tipo="erro" class="mt-3">{{ erroLogo }}</Aviso>
          <div class="mt-3 flex items-center gap-4">
            <img
              v-if="loja?.logoUrl"
              :src="loja.logoUrl"
              alt="Logo da loja"
              class="h-14 w-14 rounded-plaqueta border-2 border-tinta object-contain"
            />
            <label
              class="inline-flex min-h-[44px] cursor-pointer items-center rounded-pilula border-2 border-tinta px-5 font-texto text-sm font-semibold text-tinta hover:bg-tinta/5 focus-within:ring-2 focus-within:ring-indigo"
            >
              {{ enviandoLogo ? 'Enviando…' : 'Escolher arquivo' }}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                class="sr-only"
                :disabled="enviandoLogo"
                @change="aoEscolherLogo"
              />
            </label>
          </div>
        </div>
      </section>

      <!-- Modelos de mensagem -->
      <section class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-titulo text-lg font-semibold">Modelos de mensagem</h2>
          <Botao variante="fantasma" @click="abrirNovoModelo">Novo modelo</Botao>
        </div>

        <EstadoBicho
          v-if="carregandoModelos"
          tom="carregando"
          titulo="Carregando modelos…"
          class="mt-3"
        />
        <EstadoBicho
          v-else-if="erroModelos"
          tom="erro"
          titulo="Não foi possível carregar os modelos"
          class="mt-3"
        >
          {{ erroModelos.message }}
        </EstadoBicho>
        <EstadoBicho
          v-else-if="(modelos ?? []).length === 0"
          especie="coelho"
          tom="vazio"
          titulo="Nenhum modelo cadastrado ainda"
          class="mt-3"
        >
          Crie um modelo para reutilizar nas mensagens da loja.
        </EstadoBicho>
        <ul v-else class="mt-3 flex flex-col gap-2">
          <li
            v-for="modelo in modelos"
            :key="modelo.id"
            class="rounded-plaqueta border-2 border-tinta/30 p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-titulo font-semibold">{{ modelo.nome }}</p>
              <span class="font-texto text-xs text-tinta/60">{{ modelo.canal }}</span>
            </div>
            <p class="mt-1 font-texto text-sm text-tinta/70">{{ modelo.corpo }}</p>
          </li>
        </ul>
      </section>

      <!-- Equipe -->
      <section class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-titulo text-lg font-semibold">Equipe</h2>
          <Botao variante="fantasma" @click="abrirNovoConvite">Convidar</Botao>
        </div>

        <EstadoBicho
          v-if="carregandoEquipe"
          tom="carregando"
          titulo="Carregando equipe…"
          class="mt-3"
        />
        <EstadoBicho
          v-else-if="erroEquipe"
          tom="erro"
          titulo="Não foi possível carregar a equipe"
          class="mt-3"
        >
          {{ erroEquipe.message }}
        </EstadoBicho>
        <EstadoBicho
          v-else-if="(equipe ?? []).length === 0"
          especie="gato"
          tom="vazio"
          titulo="Nenhum membro além de você"
          class="mt-3"
        >
          Convide quem trabalha com você para dividir os lembretes.
        </EstadoBicho>
        <ul v-else class="mt-3 flex flex-col gap-2">
          <li
            v-for="membro in equipe"
            :key="membro.id"
            class="flex flex-wrap items-center justify-between gap-2 rounded-plaqueta border-2 border-tinta/30 p-3"
          >
            <div>
              <p class="font-titulo font-semibold">{{ membro.nome }}</p>
              <p class="font-texto text-sm text-tinta/60">{{ membro.email }}</p>
            </div>
            <span class="font-texto text-xs text-tinta/60">{{ membro.perfil }}</span>
          </li>
        </ul>

        <div
          v-if="carregandoConvites || erroConvites || (convites ?? []).length > 0"
          class="mt-4 border-t-2 border-tinta/20 pt-3"
        >
          <h3 class="font-titulo text-base font-semibold">Convites pendentes</h3>
          <EstadoBicho
            v-if="carregandoConvites"
            tom="carregando"
            titulo="Carregando convites…"
            class="mt-2"
          />
          <EstadoBicho
            v-else-if="erroConvites"
            tom="erro"
            titulo="Não foi possível carregar os convites"
            class="mt-2"
          >
            {{ erroConvites.message }}
          </EstadoBicho>
          <ul v-else class="mt-2 flex flex-col gap-1.5">
            <li
              v-for="convite in convites"
              :key="convite.id"
              class="flex flex-wrap items-center justify-between gap-2 font-texto text-sm"
            >
              <span>{{ convite.email }} · {{ convite.perfil }}</span>
              <span class="text-tinta/60">
                {{ convite.usadoEm ? 'aceito' : 'aguardando' }}
              </span>
            </li>
          </ul>
        </div>
      </section>
    </template>

    <!-- Modal: novo modelo -->
    <Modal :aberto="modeloAberto" titulo="Novo modelo de mensagem" @fechar="modeloAberto = false">
      <Aviso v-if="erroModeloGeral" tipo="erro" class="mb-3">{{ erroModeloGeral }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="salvarModelo">
        <Campo v-model="formModelo.nome" rotulo="Nome" obrigatorio :erro="errosModelo.nome" />
        <div class="flex flex-col gap-1.5">
          <label for="modelo-canal" class="font-texto text-sm font-medium text-tinta">Canal</label>
          <select
            id="modelo-canal"
            v-model="formModelo.canal"
            class="min-h-[44px] rounded-plaqueta border-2 border-tinta/30 bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          >
            <option v-for="canal in Object.values(CANAIS_MENSAGEM)" :key="canal" :value="canal">
              {{ canal }}
            </option>
          </select>
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="modelo-corpo" class="font-texto text-sm font-medium text-tinta">Mensagem</label>
          <textarea
            id="modelo-corpo"
            v-model="formModelo.corpo"
            rows="4"
            class="rounded-plaqueta border-2 border-tinta/30 bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          />
          <p v-if="errosModelo.corpo" class="text-sm text-coral">{{ errosModelo.corpo }}</p>
        </div>
        <label class="flex min-h-[44px] items-start gap-2 font-texto text-sm text-tinta">
          <input
            v-model="formModelo.padrao"
            type="checkbox"
            class="mt-1 h-5 w-5 shrink-0 rounded border-tinta/30 text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          />
          <span>Usar como modelo padrão da loja.</span>
        </label>
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvandoModelo" @click="modeloAberto = false">
          Cancelar
        </Botao>
        <Botao :carregando="salvandoModelo" @click="salvarModelo">Salvar modelo</Botao>
      </template>
    </Modal>

    <!-- Modal: convite -->
    <Modal
      :aberto="conviteAberto"
      titulo="Convidar para a equipe"
      descricao="Envie o link abaixo para a pessoa definir a própria senha."
      @fechar="conviteAberto = false"
    >
      <Aviso v-if="erroConviteGeral" tipo="erro" class="mb-3">{{ erroConviteGeral }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="salvarConvite">
        <Campo
          v-model="formConvite.email"
          rotulo="E-mail"
          tipo="email"
          obrigatorio
          :erro="errosConvite.email"
        />
        <div class="flex flex-col gap-1.5">
          <label for="convite-perfil" class="font-texto text-sm font-medium text-tinta">Perfil</label>
          <select
            id="convite-perfil"
            v-model="formConvite.perfil"
            class="min-h-[44px] rounded-plaqueta border-2 border-tinta/30 bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          >
            <option :value="PERFIS.ATENDENTE">Atendente</option>
            <option :value="PERFIS.DONO">Dono</option>
          </select>
        </div>
        <Aviso v-if="linkConvite" tipo="sucesso" titulo="Convite criado">
          <span class="break-all">{{ linkConvite }}</span>
        </Aviso>
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvandoConvite" @click="conviteAberto = false">
          Fechar
        </Botao>
        <Botao :carregando="salvandoConvite" @click="salvarConvite">Criar convite</Botao>
      </template>
    </Modal>
  </div>
</template>
