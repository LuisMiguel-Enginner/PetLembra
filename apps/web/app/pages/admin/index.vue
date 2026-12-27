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
import {
  PLANOS,
  STATUS_ASSINATURA,
  STATUS_LOJA,
  type LojaPlataforma,
  type StatusLoja
} from '@petlembra/shared'

definePageMeta({ layout: 'admin' })

const api = useApi()

const { data, pending, error, refresh } = await useAsyncData('plataforma-lojas', () =>
  api.listarLojasPlataforma()
)

const lojas = computed(() => data.value?.lojas ?? [])
const { data: resumo, error: erroResumo } = await useAsyncData('plataforma-resumo', () =>
  api.listarResumoPlataforma()
)
const { data: auditoria } = await useAsyncData('plataforma-auditoria', () =>
  api.listarAuditoriaPlataforma(undefined, 50)
)
const { data: webhooks } = await useAsyncData('plataforma-webhooks', () =>
  api.listarWebhooksPlataforma()
)
const { data: errosApi } = await useAsyncData('plataforma-erros', () => api.listarErrosPlataforma())
const { data: conformidade } = await useAsyncData('plataforma-conformidade', () =>
  api.obterConformidadePlataforma()
)

const busca = ref('')
const lojasFiltradas = computed(() => {
  const termo = busca.value.trim().toLocaleLowerCase('pt-BR')
  if (!termo) return lojas.value
  return lojas.value.filter(
    (loja) =>
      loja.nome.toLocaleLowerCase('pt-BR').includes(termo) ||
      loja.emailDono?.toLocaleLowerCase('pt-BR').includes(termo)
  )
})

const totalLojas = computed(
  () => resumo.value?.lojasPorStatus.reduce((total, item) => total + item.total, 0) ?? 0
)
const lojasPagantes = computed(
  () => resumo.value?.mrrPorPlano.reduce((total, item) => total + item.lojas, 0) ?? 0
)
const lojasBloqueadas = computed(
  () =>
    resumo.value?.lojasPorStatus.find((item) => item.status === STATUS_LOJA.BLOQUEADA)?.total ?? 0
)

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
const cancelamentoAberto = ref(false)
const motivoCancelamento = ref('')
const senhaAdmin = ref('')
const codigoMfa = ref('')
const lojaPlanoAlvo = ref<LojaPlataforma | null>(null)
const planoSelecionado = ref<string>(PLANOS.ESSENCIAL)
const trialAte = ref('')
const expurgoAberto = ref(false)
const modoExpurgo = ref<'agendar' | 'executar'>('agendar')
const expurgoAlvo = ref<LojaPlataforma | null>(null)
const confirmacaoLojaId = ref('')
const senhaExpurgo = ref('')
const codigoMfaExpurgo = ref('')
const sucessoAcao = ref('')

function abrirBloqueio(loja: LojaPlataforma) {
  lojaAlvo.value = loja
  motivo.value = ''
  senhaAdmin.value = ''
  codigoMfa.value = ''
  erroAcao.value = ''
  bloqueioAberto.value = true
}

async function confirmarBloqueio() {
  if (!lojaAlvo.value) return
  processando.value = true
  erroAcao.value = ''
  try {
    const texto = motivo.value.trim()
    await api.bloquearLoja(lojaAlvo.value.id, {
      ...(texto ? { motivo: texto } : {}),
      senha: senhaAdmin.value,
      codigoMfa: codigoMfa.value || undefined
    })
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

function abrirCancelamento(loja: LojaPlataforma) {
  lojaAlvo.value = loja
  motivoCancelamento.value = ''
  senhaAdmin.value = ''
  codigoMfa.value = ''
  erroAcao.value = ''
  cancelamentoAberto.value = true
}

async function confirmarCancelamento() {
  if (!lojaAlvo.value) return
  processando.value = true
  erroAcao.value = ''
  try {
    await api.cancelarLoja(lojaAlvo.value.id, {
      motivo: motivoCancelamento.value,
      senha: senhaAdmin.value,
      codigoMfa: codigoMfa.value || undefined
    })
    cancelamentoAberto.value = false
    await refresh()
  } catch (erro) {
    erroAcao.value = erro instanceof ErroApi ? erro.message : 'Não foi possível cancelar a loja.'
  } finally {
    processando.value = false
  }
}

function abrirPlano(loja: LojaPlataforma) {
  lojaPlanoAlvo.value = loja
  planoSelecionado.value = loja.plano ?? PLANOS.ESSENCIAL
  trialAte.value = loja.trialAte ?? ''
  senhaAdmin.value = ''
  codigoMfa.value = ''
  erroAcao.value = ''
}

async function salvarPlano() {
  if (!lojaPlanoAlvo.value) return
  processando.value = true
  erroAcao.value = ''
  try {
    await api.alterarPlanoLoja(lojaPlanoAlvo.value.id, {
      plano: planoSelecionado.value,
      trialAte: trialAte.value || null,
      senha: senhaAdmin.value,
      codigoMfa: codigoMfa.value || undefined
    })
    lojaPlanoAlvo.value = null
    await refresh()
  } catch (erro) {
    erroAcao.value = erro instanceof ErroApi ? erro.message : 'Não foi possível atualizar o plano.'
  } finally {
    processando.value = false
  }
}

function abrirExpurgo(loja: LojaPlataforma, modo: 'agendar' | 'executar') {
  expurgoAlvo.value = loja
  modoExpurgo.value = modo
  confirmacaoLojaId.value = ''
  senhaExpurgo.value = ''
  codigoMfaExpurgo.value = ''
  erroAcao.value = ''
  sucessoAcao.value = ''
  expurgoAberto.value = true
}

async function confirmarExpurgo() {
  if (!expurgoAlvo.value) return
  processando.value = true
  erroAcao.value = ''
  try {
    const dados = {
      confirmarLojaId: confirmacaoLojaId.value,
      senha: senhaExpurgo.value,
      codigoMfa: codigoMfaExpurgo.value || undefined
    }
    if (modoExpurgo.value === 'agendar') {
      const resposta = await api.agendarExpurgoLoja(expurgoAlvo.value.id, dados)
      sucessoAcao.value = `Expurgo agendado para ${new Date(resposta.expurgoEm).toLocaleString('pt-BR')}.`
    } else {
      const resposta = await api.expurgarLoja(expurgoAlvo.value.id, dados)
      sucessoAcao.value = resposta.mensagem
    }
    expurgoAberto.value = false
    await refresh()
  } catch (erro) {
    erroAcao.value = erro instanceof ErroApi ? erro.message : 'Não foi possível concluir o expurgo.'
  } finally {
    processando.value = false
  }
}

function moeda(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const planoPorValor: Record<string, string> = {
  [PLANOS.ESSENCIAL]: 'Essencial',
  [PLANOS.PRO]: 'Pro'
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
    <Aviso v-if="sucessoAcao" tipo="sucesso">{{ sucessoAcao }}</Aviso>

    <Aviso v-if="erroResumo" tipo="erro" titulo="Não foi possível carregar as métricas">
      {{ erroResumo.message }}
    </Aviso>

    <section v-if="resumo" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Total de lojas</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ totalLojas }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Lojas pagantes</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ lojasPagantes }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Lojas bloqueadas</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ lojasBloqueadas }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">MRR atual</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ moeda(resumo.mrrCentavos) }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Novas lojas · 30 dias</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ resumo.novasLojas30d }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Cancelamentos · 30 dias</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ resumo.cancelamentos30d }}</p>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="text-sm text-tinta/60">Ticket médio · lojas ativas</p>
        <p class="mt-1 font-titulo text-2xl font-bold">{{ moeda(resumo.ticketMedioCentavos) }}</p>
      </article>
    </section>

    <section v-if="resumo" class="grid gap-4 lg:grid-cols-2">
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <h2 class="font-titulo text-lg font-semibold">MRR por plano e lojas por status</h2>
        <ul class="mt-3 flex flex-col gap-2 text-sm">
          <li v-for="item in resumo.mrrPorPlano" :key="item.plano">
            {{ item.plano }} · {{ moeda(item.valorCentavos) }} · {{ item.lojas }} lojas
          </li>
          <li v-for="item in resumo.lojasPorStatus" :key="item.status">
            {{ item.status }} · {{ item.total }} lojas
          </li>
        </ul>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <h2 class="font-titulo text-lg font-semibold">Inadimplência e trials</h2>
        <ul class="mt-3 flex flex-col gap-2 text-sm">
          <li v-for="item in resumo.inadimplentes" :key="item.lojaId">
            {{ item.nome }} · {{ moeda(item.valorCentavos) }} · {{ item.diasAtraso }} dias em atraso
          </li>
          <li v-for="item in resumo.trials" :key="item.lojaId">
            {{ item.nome }} · trial até {{ item.trialAte }}
          </li>
          <li v-if="!resumo.inadimplentes.length && !resumo.trials.length">
            Nenhuma pendência ou trial ativo.
          </li>
        </ul>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <h2 class="font-titulo text-lg font-semibold">Uso por loja · últimos 30 dias</h2>
        <ul class="mt-3 flex flex-col gap-2 text-sm">
          <li v-for="item in resumo.uso" :key="item.lojaId">
            {{ item.nome }} · {{ item.eventos30d }} eventos · {{ item.contatos30d }} contatos ·
            {{ item.tutores }} tutores · {{ item.animais }} animais
            <strong v-if="item.risco" class="text-telha"> · uso em queda</strong>
            <strong v-if="item.pertoDoLimite" class="text-telha"> · perto do limite</strong>
          </li>
        </ul>
      </article>
      <article class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <h2 class="font-titulo text-lg font-semibold">Webhooks Asaas</h2>
        <p class="mt-2 text-sm">
          {{ webhooks?.processados ?? 0 }} processados de {{ webhooks?.recebidos ?? 0 }} recebidos
        </p>
        <ul class="mt-2 max-h-40 overflow-auto text-xs">
          <li v-for="item in webhooks?.itens ?? []" :key="String(item.eventoId)">
            {{ item.tipo }} · {{ item.criadoEm }} ·
            {{ item.processado ? 'processado' : 'pendente' }}
          </li>
        </ul>
      </article>
    </section>

    <Campo
      v-model="busca"
      rotulo="Buscar loja"
      placeholder="Nome da loja ou e-mail do dono"
      inputmode="search"
    />

    <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando as lojas…" />

    <EstadoBicho
      v-else-if="lojas.length === 0"
      especie="cavalo"
      tom="vazio"
      titulo="Nenhuma loja cadastrada"
    >
      Quando uma loja se cadastrar, ela aparece aqui.
    </EstadoBicho>

    <EstadoBicho
      v-else-if="lojasFiltradas.length === 0"
      especie="cavalo"
      tom="vazio"
      titulo="Nenhuma loja encontrada"
    >
      Tente buscar pelo nome da loja ou pelo e-mail do dono.
    </EstadoBicho>

    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="loja in lojasFiltradas"
        :key="loja.id"
        class="rounded-plaqueta border-2 border-tinta bg-giz p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-titulo text-lg font-semibold">{{ loja.nome }}</p>
            <p class="font-texto text-sm text-tinta/60">
              Dono: {{ loja.emailDono ?? 'não informado' }} · {{ loja.animaisAtivos }} animais ·
              {{ loja.usuariosAtivos }} usuários ativos · Criada em
              {{ formatarCriacao(loja.criadoEm) }} ·
              <span v-if="loja.assinatura"
                >assinatura: {{ rotulosAssinatura[loja.assinatura] }}</span
              >
              <span v-else>sem assinatura</span>
              <span v-if="loja.plano">
                · {{ planoPorValor[loja.plano] ?? loja.plano }} ·
                {{ moeda(loja.valorCentavos ?? 0) }}/mês</span
              >
              <span v-if="loja.bloqueioOrigem"> · bloqueio: {{ loja.bloqueioOrigem }}</span>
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
          <Botao
            v-if="loja.status !== STATUS_LOJA.CANCELADA"
            variante="fantasma"
            :desabilitado="processando"
            @click="abrirPlano(loja)"
          >
            Plano / cortesia
          </Botao>
          <Botao
            v-if="loja.status !== STATUS_LOJA.CANCELADA"
            variante="perigo"
            :desabilitado="processando"
            @click="abrirCancelamento(loja)"
          >
            Cancelar loja
          </Botao>
          <template v-if="loja.status === STATUS_LOJA.CANCELADA">
            <Botao
              variante="fantasma"
              :desabilitado="processando"
              @click="abrirExpurgo(loja, 'agendar')"
            >
              Agendar expurgo (30 dias)
            </Botao>
            <Botao
              variante="perigo"
              :desabilitado="processando"
              @click="abrirExpurgo(loja, 'executar')"
            >
              Expurgar dados
            </Botao>
          </template>
        </div>
      </li>
    </ul>

    <section class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
      <h2 class="font-titulo text-lg font-semibold">Auditoria recente</h2>
      <div class="mt-3 max-h-72 overflow-auto">
        <ul class="flex flex-col divide-y divide-tinta/10 text-sm">
          <li v-for="item in auditoria?.itens ?? []" :key="String(item.id)" class="py-2">
            <strong>{{ item.acao }}</strong> · {{ item.entidade }} {{ item.entidadeId }} ·
            {{ item.criadoEm }}
          </li>
        </ul>
      </div>
      <p class="mt-3 text-xs text-tinta/60">
        Erros 5xx nos últimos 7 dias:
        {{ errosApi?.itens.reduce((total, item) => total + item.total, 0) ?? 0 }} · Lojas com
        registro LGPD: {{ conformidade?.lojas.length ?? 0 }}
      </p>
    </section>

    <!-- Modal: bloquear loja -->
    <Modal
      :aberto="bloqueioAberto"
      titulo="Bloquear loja"
      :descricao="
        lojaAlvo ? `A loja ${lojaAlvo.nome} perde o acesso até ser reativada.` : undefined
      "
      @fechar="bloqueioAberto = false"
    >
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="confirmarBloqueio">
        <Campo
          v-model="motivo"
          rotulo="Motivo (opcional)"
          ajuda="Fica registrado na auditoria da plataforma."
        />
        <Campo
          v-model="senhaAdmin"
          tipo="password"
          rotulo="Sua senha"
          autocomplete="current-password"
          obrigatorio
        />
        <Campo
          v-model="codigoMfa"
          rotulo="Código MFA"
          autocomplete="one-time-code"
          inputmode="numeric"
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

    <Modal
      :aberto="cancelamentoAberto"
      titulo="Cancelar loja"
      :descricao="
        lojaAlvo
          ? `O acesso de ${lojaAlvo.nome} será encerrado. O cancelamento ficará registrado na auditoria.`
          : undefined
      "
      @fechar="cancelamentoAberto = false"
    >
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <div class="flex flex-col gap-3">
        <Campo v-model="motivoCancelamento" rotulo="Motivo" obrigatorio />
        <Campo
          v-model="senhaAdmin"
          rotulo="Sua senha"
          tipo="password"
          autocomplete="current-password"
          obrigatorio
        />
        <Campo
          v-model="codigoMfa"
          rotulo="Código MFA"
          inputmode="numeric"
          autocomplete="one-time-code"
        />
      </div>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="processando" @click="cancelamentoAberto = false"
          >Voltar</Botao
        >
        <Botao variante="perigo" :carregando="processando" @click="confirmarCancelamento"
          >Confirmar cancelamento</Botao
        >
      </template>
    </Modal>

    <Modal
      :aberto="lojaPlanoAlvo !== null"
      titulo="Plano e cortesia"
      :descricao="lojaPlanoAlvo ? `Atualizar cobrança de ${lojaPlanoAlvo.nome}.` : undefined"
      @fechar="lojaPlanoAlvo = null"
    >
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <div class="flex flex-col gap-3">
        <label class="flex flex-col gap-1 text-sm font-medium">
          Plano
          <select
            v-model="planoSelecionado"
            class="min-h-[48px] rounded-lg border border-tinta/20 bg-white px-3"
          >
            <option :value="PLANOS.ESSENCIAL">Essencial</option>
            <option :value="PLANOS.PRO">Pro</option>
          </select>
        </label>
        <Campo v-model="trialAte" tipo="date" rotulo="Cortesia até (opcional)" />
        <Campo
          v-model="senhaAdmin"
          rotulo="Sua senha"
          tipo="password"
          autocomplete="current-password"
          obrigatorio
        />
        <Campo
          v-model="codigoMfa"
          rotulo="Código MFA"
          inputmode="numeric"
          autocomplete="one-time-code"
        />
      </div>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="processando" @click="lojaPlanoAlvo = null"
          >Cancelar</Botao
        >
        <Botao :carregando="processando" @click="salvarPlano">Salvar</Botao>
      </template>
    </Modal>

    <Modal
      :aberto="expurgoAberto"
      :titulo="modoExpurgo === 'agendar' ? 'Agendar expurgo de dados' : 'Expurgar dados da loja'"
      :descricao="
        expurgoAlvo
          ? `Esta ação é irreversível para ${expurgoAlvo.nome}. Confirme o identificador exato da loja.`
          : undefined
      "
      @fechar="expurgoAberto = false"
    >
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <div class="flex flex-col gap-3">
        <Campo v-model="confirmacaoLojaId" rotulo="ID exato da loja" obrigatorio />
        <Campo
          v-model="senhaExpurgo"
          tipo="password"
          rotulo="Sua senha"
          autocomplete="current-password"
          obrigatorio
        />
        <Campo
          v-model="codigoMfaExpurgo"
          rotulo="Código MFA"
          autocomplete="one-time-code"
          inputmode="numeric"
        />
      </div>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="processando" @click="expurgoAberto = false"
          >Cancelar</Botao
        >
        <Botao variante="perigo" :carregando="processando" @click="confirmarExpurgo">
          {{ modoExpurgo === 'agendar' ? 'Agendar' : 'Expurgar agora' }}
        </Botao>
      </template>
    </Modal>
  </div>
</template>
