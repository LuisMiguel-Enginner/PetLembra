<script setup lang="ts">
import { computed, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Modal from '~/components/ui/Modal.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { ErroApi } from '~/lib/api/client'
import { STATUS_ASSINATURA, STATUS_LOJA, type LojaPlataforma, type StatusLoja } from '@petlembra/shared'

definePageMeta({ layout: 'admin' })

const api = useApi()

const { data, pending, error, refresh } = await useAsyncData('plataforma-lojas', () =>
  api.listarLojasPlataforma()
)

const lojas = computed(() => data.value?.lojas ?? [])

const rotulosLoja: Record<StatusLoja, { selo: string; estado: 'em_dia' | 'atrasado' }> = {
  [STATUS_LOJA.ATIVA]: { selo: 'Ativa', estado: 'em_dia' },
  [STATUS_LOJA.BLOQUEADA]: { selo: 'Bloqueada', estado: 'atrasado' },
  [STATUS_LOJA.CANCELADA]: { selo: 'Cancelada', estado: 'atrasado' }
}

const rotulosAssinatura = {
  [STATUS_ASSINATURA.TESTE]: 'teste',
  [STATUS_ASSINATURA.ATIVA]: 'ativa',
  [STATUS_ASSINATURA.INADIMPLENTE]: 'inadimplente',
  [STATUS_ASSINATURA.CANCELADA]: 'cancelada'
} as const

const formatadorData = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeZone: 'America/Sao_Paulo'
})
function formatarCriacao(iso: string): string {
  return formatadorData.format(new Date(iso))
}

/* ----- Bloquear / desbloquear ----- */
const bloqueioAberto = ref(false)
const lojaAlvo = ref<LojaPlataforma | null>(null)
const motivo = ref('')
const processando = ref(false)
const erroAcao = ref('')

function abrirBloqueio(loja: LojaPlataforma) {
  lojaAlvo.value = loja
  motivo.value = ''
  erroAcao.value = ''
  bloqueioAberto.value = true
}

async function confirmarBloqueio() {
  if (!lojaAlvo.value) return
  processando.value = true
  erroAcao.value = ''
  try {
    const texto = motivo.value.trim()
    await api.bloquearLoja(lojaAlvo.value.id, texto ? { motivo: texto } : {})
    bloqueioAberto.value = false
    await refresh()
  } catch (erro) {
    erroAcao.value = erro instanceof ErroApi ? erro.message : 'Não foi possível bloquear a loja.'
  } finally {
    processando.value = false
  }
}

async function desbloquear(loja: LojaPlataforma) {
  processando.value = true
  erroAcao.value = ''
  try {
    await api.desbloquearLoja(loja.id)
    await refresh()
  } catch (erro) {
    erroAcao.value = erro instanceof ErroApi ? erro.message : 'Não foi possível reativar a loja.'
  } finally {
    processando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Lojas</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Acompanhe as lojas da plataforma e bloqueie ou reative o acesso quando necessário.
      </p>
    </header>

    <EstadoBicho v-if="error" tom="erro" titulo="Não foi possível carregar as lojas">
      {{ error.message }}
    </EstadoBicho>

    <Aviso v-if="erroAcao" tipo="erro">{{ erroAcao }}</Aviso>

    <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando as lojas…" />

    <EstadoBicho
      v-else-if="lojas.length === 0"
      especie="cavalo"
      tom="vazio"
      titulo="Nenhuma loja cadastrada"
    >
      Quando uma loja se cadastrar, ela aparece aqui.
    </EstadoBicho>

    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="loja in lojas"
        :key="loja.id"
        class="rounded-plaqueta border-2 border-tinta bg-giz p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-titulo text-lg font-semibold">{{ loja.nome }}</p>
            <p class="font-texto text-sm text-tinta/60">
              Criada em {{ formatarCriacao(loja.criadoEm) }} ·
              <span v-if="loja.assinatura">assinatura: {{ rotulosAssinatura[loja.assinatura] }}</span>
              <span v-else>sem assinatura</span>
            </p>
          </div>
          <Selo :estado="rotulosLoja[loja.status].estado" :texto="rotulosLoja[loja.status].selo" />
        </div>

        <div class="mt-3 flex flex-wrap gap-2">
          <Botao
            v-if="loja.status === STATUS_LOJA.ATIVA"
            variante="perigo"
            :desabilitado="processando"
            @click="abrirBloqueio(loja)"
          >
            Bloquear
          </Botao>
          <Botao
            v-else
            variante="secundario"
            :desabilitado="processando"
            @click="desbloquear(loja)"
          >
            Reativar
          </Botao>
        </div>
      </li>
    </ul>

    <!-- Modal: bloquear loja -->
    <Modal
      :aberto="bloqueioAberto"
      titulo="Bloquear loja"
      :descricao="lojaAlvo ? `A loja ${lojaAlvo.nome} perde o acesso até ser reativada.` : undefined"
      @fechar="bloqueioAberto = false"
    >
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="confirmarBloqueio">
        <Campo
          v-model="motivo"
          rotulo="Motivo (opcional)"
          ajuda="Fica registrado na auditoria da plataforma."
        />
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="processando" @click="bloqueioAberto = false">
          Cancelar
        </Botao>
        <Botao variante="perigo" :carregando="processando" @click="confirmarBloqueio">
          Bloquear
        </Botao>
      </template>
    </Modal>
  </div>
</template>
