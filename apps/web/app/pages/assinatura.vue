<script setup lang="ts">
import { beneficiosDoPlano } from '~/utils/planos'
import { computed, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Selo from '~/components/ui/Selo.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import { useApi } from '~/composables/useApi'
import { useAssinaturaAcesso } from '~/composables/useAssinaturaAcesso'
import { useSessao } from '~/composables/useSessao'
import { ErroApi } from '~/lib/api/client'
import { formatarDataCompleta } from '~/utils/datas'
import {
  PERFIS,
  PLANOS,
  DIAS_TESTE_GRATIS,
  STATUS_ASSINATURA,
  VALOR_PLANOS,
  type Plano,
  type StatusAssinatura
} from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const api = useApi()
const rota = useRoute()
const { usuario, loja } = useSessao()
const acessoAssinatura = useAssinaturaAcesso()
const ehDono = computed(() => usuario.value?.perfil === PERFIS.DONO)

// A loja pode não ter assinatura ainda; a API responde 404 e tratamos como nulo.
const { data: assinatura, pending, error, refresh } = await useAsyncData(
  'assinatura-atual',
  async () => {
    try {
      return await api.buscarAssinatura()
    } catch (erro) {
      if (erro instanceof ErroApi && erro.codigo === 'NAO_ENCONTRADO') return null
      throw erro
    }
  }
)
if (loja.value && assinatura.value !== undefined) {
  acessoAssinatura.guardar(loja.value.id, assinatura.value)
}

const escolhendo = ref<Plano | null>(null)
const tipoAcao = ref<'pagar' | 'teste' | null>(null)
const erroEscolha = ref('')
const avisoAcesso = computed(() => {
  const motivo = rota.query.motivo
  if (motivo === 'sem-assinatura') {
    return 'Para acessar o sistema, escolha um plano ou inicie seu teste grátis de 3 dias.'
  }
  if (motivo === 'teste-expirado') {
    return 'Seu teste grátis terminou. Escolha um plano para voltar a usar o PetLembra.'
  }
  if (motivo === 'assinatura-cancelada') {
    return 'Sua assinatura foi cancelada. Escolha um plano para voltar a usar o PetLembra.'
  }
  if (motivo === 'pagamento-pendente') {
    return 'É necessário regularizar o pagamento para acessar as telas da loja.'
  }
  return ''
})

const podeIniciarTeste = computed(
  () =>
    !assinatura.value ||
    (assinatura.value.status === STATUS_ASSINATURA.INADIMPLENTE && !assinatura.value.trialAte)
)

async function escolher(plano: Plano) {
  erroEscolha.value = ''
  escolhendo.value = plano
  tipoAcao.value = 'pagar'
  try {
    const resposta = await api.escolherPlano({ plano })
    if (loja.value) acessoAssinatura.guardar(loja.value.id, resposta)
    const { linkPagamento } = resposta
    if (linkPagamento) return window.location.assign(linkPagamento)
    await refresh()
    erroEscolha.value = 'Não foi possível gerar o link de pagamento. Tente novamente mais tarde.'
  } catch (erro) {
    erroEscolha.value =
      erro instanceof ErroApi ? erro.message : 'Não foi possível escolher o plano.'
  } finally {
    escolhendo.value = null
    tipoAcao.value = null
  }
}

async function iniciarTeste(plano: Plano) {
  erroEscolha.value = ''
  escolhendo.value = plano
  tipoAcao.value = 'teste'
  try {
    const assinatura = await api.iniciarTesteGratis({ plano })
    if (loja.value) acessoAssinatura.guardar(loja.value.id, assinatura)
    await navigateTo('/')
  } catch (erro) {
    erroEscolha.value =
      erro instanceof ErroApi ? erro.message : 'Não foi possível iniciar o teste grátis.'
  } finally {
    escolhendo.value = null
    tipoAcao.value = null
  }
}

const planos = [
  { valor: PLANOS.ESSENCIAL, nome: 'Essencial' },
  { valor: PLANOS.PRO, nome: 'Pro' }
] as const

const rotulosStatus: Record<StatusAssinatura, { selo: string; estado: 'em_dia' | 'chamar_hoje' | 'atrasado' }> = {
  [STATUS_ASSINATURA.TESTE]: { selo: 'Teste grátis', estado: 'chamar_hoje' },
  [STATUS_ASSINATURA.ATIVA]: { selo: 'Ativa', estado: 'em_dia' },
  [STATUS_ASSINATURA.INADIMPLENTE]: { selo: 'Aguardando pagamento', estado: 'atrasado' },
  [STATUS_ASSINATURA.CANCELADA]: { selo: 'Cancelada', estado: 'atrasado' }
}

const status = computed(() => assinatura.value?.status)
const infoStatus = computed(() =>
  status.value ? rotulosStatus[status.value] : { selo: 'Sem assinatura', estado: 'chamar_hoje' as const }
)
const emAtraso = computed(
  () =>
    status.value === STATUS_ASSINATURA.INADIMPLENTE ||
    status.value === STATUS_ASSINATURA.CANCELADA
)

function formatarValor(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="font-titulo text-3xl font-bold tracking-tight">Assinatura</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">O plano da sua loja no PetLembra.</p>
    </header>

    <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando a assinatura…" />

    <EstadoBicho
      v-else-if="error"
      tom="erro"
      titulo="Não foi possível carregar a assinatura"
    >
      {{ error.message }}
    </EstadoBicho>

    <template v-else>
      <Aviso v-if="avisoAcesso" tipo="atencao" titulo="Assinatura necessária">
        {{ avisoAcesso }}
      </Aviso>

      <Aviso v-if="emAtraso" tipo="atencao" titulo="Pagamento pendente">
        Regularize o pagamento para manter o acesso ao PetLembra.
      </Aviso>

      <!-- Situação atual -->
      <section v-if="assinatura" class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-titulo text-lg font-semibold">Situação atual</h2>
          <Selo :estado="infoStatus.estado" :texto="infoStatus.selo" />
        </div>

        <dl class="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <div>
            <dt class="font-texto text-xs uppercase tracking-wide text-tinta/60">Plano</dt>
            <dd class="font-titulo text-base font-semibold capitalize">{{ assinatura.plano }}</dd>
          </div>
          <div>
            <dt class="font-texto text-xs uppercase tracking-wide text-tinta/60">Valor mensal</dt>
            <dd class="font-titulo text-base font-semibold">
              {{ formatarValor(assinatura.valorCentavos) }}
            </dd>
          </div>
          <div v-if="assinatura.trialAte">
            <dt class="font-texto text-xs uppercase tracking-wide text-tinta/60">Teste grátis até</dt>
            <dd class="font-titulo text-base font-semibold">
              {{ formatarDataCompleta(assinatura.trialAte) }}
            </dd>
          </div>
          <div v-if="assinatura.proximoVencimento">
            <dt class="font-texto text-xs uppercase tracking-wide text-tinta/60">
              Próximo vencimento
            </dt>
            <dd class="font-titulo text-base font-semibold">
              {{ formatarDataCompleta(assinatura.proximoVencimento) }}
            </dd>
          </div>
        </dl>
      </section>

      <EstadoBicho
        v-else
        especie="cachorro"
        tom="vazio"
        titulo="Sua loja ainda não tem um plano"
      >
        Escolha um plano abaixo para ativar os lembretes. A primeira mensalidade é paga na hora.
        Você também pode experimentar grátis por {{ DIAS_TESTE_GRATIS }} dias, sem cobrança
        automática.
      </EstadoBicho>

      <!-- Escolha de plano -->
      <section class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <h2 class="font-titulo text-lg font-semibold">
          {{ assinatura ? 'Trocar de plano' : 'Escolher plano' }}
        </h2>

        <Aviso v-if="!ehDono" tipo="info" class="mt-3">
          Apenas o dono da loja pode alterar o plano.
        </Aviso>
        <Aviso v-else-if="erroEscolha" tipo="erro" class="mt-3">{{ erroEscolha }}</Aviso>

        <div class="mt-3 grid gap-4 sm:grid-cols-2">
          <div
            v-for="plano in planos"
            :key="plano.valor"
            class="flex flex-col gap-2 rounded-plaqueta border-2 border-tinta p-4 text-tinta"
            :class="assinatura?.plano === plano.valor ? 'bg-gema' : 'bg-giz'"
          >
            <p class="font-titulo text-base font-semibold">{{ plano.nome }}</p>
            <p class="font-titulo text-3xl font-bold">
              {{ formatarValor(VALOR_PLANOS[plano.valor]) }}
              <span class="font-texto text-sm font-normal text-tinta/60">/mês</span>
            </p>
            <ul class="list-disc pl-5 text-sm">
              <li v-for="item in beneficiosDoPlano(plano.valor)" :key="item">{{ item }}</li>
            </ul>
            <div class="mt-auto pt-2">
              <Botao
                v-if="
                  assinatura?.plano === plano.valor && status === STATUS_ASSINATURA.ATIVA && !emAtraso
                "
                variante="fantasma"
                :desabilitado="true"
                largura-total
              >
                Plano atual
              </Botao>
              <Botao
                v-else
                variante="secundario"
                largura-total
                :desabilitado="!ehDono || escolhendo !== null"
                :carregando="escolhendo === plano.valor && tipoAcao === 'pagar'"
                @click="escolher(plano.valor)"
              >
                {{
                  assinatura?.plano === plano.valor && status === STATUS_ASSINATURA.TESTE
                    ? 'Assinar agora'
                    : assinatura?.plano === plano.valor
                      ? 'Pagar agora'
                      : `Escolher ${plano.nome}`
                }}
              </Botao>
              <Botao
                v-if="podeIniciarTeste && ehDono"
                variante="fantasma"
                largura-total
                :desabilitado="escolhendo !== null"
                :carregando="escolhendo === plano.valor && tipoAcao === 'teste'"
                @click="iniciarTeste(plano.valor)"
              >
                Testar {{ plano.nome }} grátis por {{ DIAS_TESTE_GRATIS }} dias
              </Botao>
            </div>
          </div>
        </div>

        <p class="mt-3 font-texto text-xs text-tinta/50">
          A cobrança é feita mensalmente.
        </p>
      </section>
    </template>
  </div>
</template>
