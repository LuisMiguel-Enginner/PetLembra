<script setup lang="ts">
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import RostoAnimal from '~/components/RostoAnimal.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Selo from '~/components/ui/Selo.vue'
import { DIAS_TESTE_GRATIS, PLANOS, TIPOS_PRODUTO, VALOR_PLANOS } from '@petlembra/shared'
import {
  compararDatas,
  estadoPlaqueta,
  formatarDataCompleta,
  formatarDiaMes,
  hojeSaoPaulo,
  somarDias
} from '~/utils/datas'

definePageMeta({ layout: false, publica: true })

const config = useRuntimeConfig()
const hoje = hojeSaoPaulo()

/* ----- Demonstração: bicho, produto e compras ----- */
const BICHOS_DEMO = [
  { id: 'cao', rotulo: 'Cão', especie: 'Cão', nome: 'Mel' },
  { id: 'gato', rotulo: 'Gato', especie: 'Gato', nome: 'Simba' },
  { id: 'calopsita', rotulo: 'Calopsita', especie: 'Calopsita', nome: 'Kiko' },
  { id: 'coelho', rotulo: 'Coelho', especie: 'Coelho', nome: 'Nino' }
] as const

const PRODUTOS_DEMO = [
  { id: 'racao', nome: 'Ração 15 kg', duracaoDias: 30, tipo: TIPOS_PRODUTO.RACAO },
  { id: 'vacina', nome: 'Vacina V10', duracaoDias: 365, tipo: TIPOS_PRODUTO.PADRAO },
  { id: 'antipulgas', nome: 'Antipulgas', duracaoDias: 30, tipo: TIPOS_PRODUTO.PADRAO }
] as const

const ANTECEDENCIA_DIAS = 3

const bichoId = ref<string>(BICHOS_DEMO[0].id)
const produtoId = ref<string>(PRODUTOS_DEMO[0].id)
const modo = ref<'primeira' | 'segunda'>('primeira')
const compra = ref(hoje)
const compra2 = ref(somarDias(hoje, 32))

const bicho = computed(() => BICHOS_DEMO.find((item) => item.id === bichoId.value) ?? BICHOS_DEMO[0])
const produto = computed(
  () => PRODUTOS_DEMO.find((item) => item.id === produtoId.value) ?? PRODUTOS_DEMO[0]
)

const especie = computed(() => bicho.value.especie)
const animalNome = computed(() => bicho.value.nome)
const produtoEhRacao = computed(() => produto.value.tipo === TIPOS_PRODUTO.RACAO)

function diasEntre(inicio: string, fim: string): number {
  return Math.round(
    (Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000
  )
}

/* A regra da ração: o ritmo só é aprendido a partir da 2ª compra. No 1º
   registro não existe previsão de recompra; produtos padrão usam `duracaoDias`. */
const intervaloDias = computed(() => diasEntre(compra.value, compra2.value))
const intervaloInvalido = computed(
  () => produtoEhRacao.value && modo.value === 'segunda' && intervaloDias.value < 1
)
const temPrevisao = computed(() => {
  if (!produtoEhRacao.value) return true
  return modo.value === 'segunda' && intervaloDias.value >= 1
})

const vencimento = computed(() => {
  if (!temPrevisao.value) return ''
  if (produtoEhRacao.value) return somarDias(compra2.value, intervaloDias.value)
  return somarDias(compra.value, produto.value.duracaoDias)
})

const dataContato = computed(() => {
  if (!temPrevisao.value) return ''
  const referencia = produtoEhRacao.value ? compra2.value : compra.value
  const candidato = somarDias(vencimento.value, -ANTECEDENCIA_DIAS)
  // O contato nunca acontece antes da compra que ancora o ciclo.
  return compararDatas(candidato, referencia) < 0 ? referencia : candidato
})

const estado = computed(() => (temPrevisao.value ? estadoPlaqueta(dataContato.value, hoje) : 'em_dia'))

const progresso = computed(() => {
  if (!temPrevisao.value) return 0
  const inicio = produtoEhRacao.value ? compra2.value : compra.value
  const total = diasEntre(inicio, vencimento.value)
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, diasEntre(inicio, hoje) / total))
})

const mensagem = computed(() => {
  if (!temPrevisao.value) {
    return `Oi! Aqui é da Sua Loja. Registramos a primeira compra da ${produto.value.nome} do ${animalNome.value}. A partir da segunda compra o PetLembra aprende o ritmo e avisa quando for hora de chamar.`
  }
  return `Oi! Aqui é da Sua Loja. ${produto.value.nome} do ${animalNome.value} já deve estar no fim. Quer que eu separe a reposição?`
})

/* Chave usada só para reavivar a animação da medalha ao trocar a escolha. */
const chaveMedalha = computed(
  () => `${bichoId.value}-${produto.value.id}-${modo.value}-${compra.value}-${compra2.value}`
)

/* ----- Planos ----- */
const LISTA_PLANOS = [
  {
    id: PLANOS.ESSENCIAL,
    nome: 'Essencial',
    valor: VALOR_PLANOS[PLANOS.ESSENCIAL],
    descricao: 'Para organizar a fila do dia e chamar de volta no WhatsApp.',
    destaque: false
  },
  {
    id: PLANOS.PRO,
    nome: 'Pro',
    valor: VALOR_PLANOS[PLANOS.PRO],
    descricao: 'Para lojas que atendem mais bichos e acompanham o resultado dos contatos.',
    destaque: true
  }
] as const

/* ----- Contato de vendas ----- */
const whatsapp = computed(() => {
  const numero = String(config.public.whatsappContato ?? '').replace(/\D/g, '')
  if (!numero) return ''
  return `https://wa.me/${numero}?text=${encodeURIComponent('Olá! Quero saber mais sobre o PetLembra.')}`
})

function formatarValor(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function irParaEntrar() {
  return navigateTo('/entrar')
}

function irParaCadastro() {
  return navigateTo('/cadastro')
}
</script>

<template>
  <div class="min-h-dvh bg-giz text-tinta">
    <header class="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
      <span class="flex items-center gap-2 font-titulo text-xl font-bold tracking-tight">
        <span
          class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-gema font-titulo text-base font-bold text-tinta"
          aria-hidden="true"
        >
          P
        </span>
        PetLembra
      </span>
      <nav class="flex items-center gap-2">
        <Botao variante="fantasma" @click="irParaEntrar">Entrar</Botao>
        <Botao @click="irParaCadastro">Criar loja</Botao>
      </nav>
    </header>

    <main class="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 pb-20">
      <!-- Topo: título grande e a demonstração interativa ao lado. -->
      <section class="grid gap-8 md:grid-cols-2 md:items-center">
        <div class="flex flex-col gap-5">
          <h1 class="font-titulo text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            O varal de coleiras da sua loja
          </h1>
          <p class="max-w-prose font-texto text-base text-tinta/70">
            Cada bicho é uma medalha. O PetLembra calcula quando o produto vai acabar, pendura a
            medalha no varal do dia e deixa a mensagem pronta para chamar no WhatsApp. Experimente:
          </p>

          <div class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-giz p-4">
            <div class="flex flex-col gap-2">
              <span id="demo-bicho" class="font-texto text-sm font-medium text-tinta">Bicho</span>
              <div
                role="group"
                aria-labelledby="demo-bicho"
                class="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                <button
                  v-for="item in BICHOS_DEMO"
                  :key="item.id"
                  type="button"
                  :aria-pressed="bichoId === item.id"
                  class="flex min-h-[44px] flex-col items-center gap-1 rounded-plaqueta border-2 px-2 py-2 font-texto text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
                  :class="
                    bichoId === item.id
                      ? 'border-tinta bg-indigo text-giz'
                      : 'border-tinta/30 bg-giz text-tinta hover:border-tinta'
                  "
                  @click="bichoId = item.id"
                >
                  <span
                    class="inline-flex h-7 w-7 items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                  >
                    <RostoAnimal
                      :especie="item.especie"
                      :cor="bichoId === item.id ? '#f7f6fd' : '#3d2fd1'"
                      :detalhe="bichoId === item.id ? '#1d1442' : '#f7f6fd'"
                    />
                  </span>
                  {{ item.rotulo }}
                </button>
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <span id="demo-produto" class="font-texto text-sm font-medium text-tinta">Produto</span>
              <div role="group" aria-labelledby="demo-produto" class="flex flex-wrap gap-2">
                <button
                  v-for="item in PRODUTOS_DEMO"
                  :key="item.id"
                  type="button"
                  :aria-pressed="produtoId === item.id"
                  class="inline-flex min-h-[44px] items-center gap-1.5 rounded-pilula border-2 px-4 py-2 font-texto text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
                  :class="
                    produtoId === item.id
                      ? 'border-tinta bg-indigo text-giz'
                      : 'border-tinta/30 bg-giz text-tinta hover:border-tinta'
                  "
                  @click="produtoId = item.id"
                >
                  {{ item.nome }}
                  <span
                    v-if="item.tipo === TIPOS_PRODUTO.RACAO"
                    class="font-texto text-xs font-medium opacity-80"
                  >
                    · aprende o ritmo
                  </span>
                </button>
              </div>
            </div>

            <div class="flex flex-col gap-3">
              <div v-if="produtoEhRacao" class="flex flex-col gap-2">
                <span id="demo-modo" class="font-texto text-sm font-medium text-tinta">
                  Quantas compras?
                </span>
                <div role="group" aria-labelledby="demo-modo" class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    :aria-pressed="modo === 'primeira'"
                    class="inline-flex min-h-[44px] items-center justify-center rounded-pilula border-2 px-4 py-2 font-texto text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
                    :class="
                      modo === 'primeira'
                        ? 'border-tinta bg-indigo text-giz'
                        : 'border-tinta/30 bg-giz text-tinta hover:border-tinta'
                    "
                    @click="modo = 'primeira'"
                  >
                    1ª compra
                  </button>
                  <button
                    type="button"
                    :aria-pressed="modo === 'segunda'"
                    class="inline-flex min-h-[44px] items-center justify-center rounded-pilula border-2 px-4 py-2 font-texto text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
                    :class="
                      modo === 'segunda'
                        ? 'border-tinta bg-indigo text-giz'
                        : 'border-tinta/30 bg-giz text-tinta hover:border-tinta'
                    "
                    @click="modo = 'segunda'"
                  >
                    2ª compra
                  </button>
                </div>
              </div>

              <Campo
                v-model="compra"
                :rotulo="produtoEhRacao ? 'Data da 1ª compra' : 'Data da compra'"
                tipo="date"
              />
              <Campo
                v-if="produtoEhRacao && modo === 'segunda'"
                v-model="compra2"
                rotulo="Data da 2ª compra"
                tipo="date"
              />
            </div>
          </div>
        </div>

        <!-- Varal de contraste com a medalha e a mensagem prontas. -->
        <div class="flex flex-col items-center gap-4 rounded-plaqueta border-2 border-tinta bg-menta p-5 sm:p-6">
          <div class="flex w-full items-center gap-3" aria-hidden="true">
            <span class="h-1.5 flex-1 rounded-pilula border-2 border-tinta bg-giz"></span>
            <span class="font-texto text-[11px] font-bold uppercase tracking-wide text-tinta">
              varal de hoje
            </span>
            <span class="h-1.5 flex-1 rounded-pilula border-2 border-tinta bg-giz"></span>
          </div>

          <div class="flex min-h-[340px] w-full items-center justify-center">
            <Transition name="plq" mode="out-in" appear>
              <Plaqueta
                :key="chaveMedalha"
                :nome="animalNome"
                :estado="estado"
                :progresso="progresso"
                :produto="produto.nome"
                :data-contato="temPrevisao ? `Chamar em ${formatarDiaMes(dataContato)}` : ''"
                :especie="especie"
                tamanho="lg"
              />
            </Transition>
          </div>

          <p
            v-if="temPrevisao"
            class="inline-flex flex-wrap items-center justify-center gap-x-2 rounded-pilula border-2 border-tinta bg-gema px-4 py-2 text-center font-texto text-sm font-semibold text-tinta"
          >
            Quando chamar:
            <span class="font-titulo font-bold">{{ formatarDataCompleta(dataContato) }}</span>
          </p>

          <Aviso v-else-if="intervaloInvalido" tipo="erro" titulo="Datas fora de ordem">
            A data da 2ª compra precisa ser posterior à da 1ª compra.
          </Aviso>

          <Aviso v-else tipo="atencao" titulo="Ainda sem previsão">
            Na 1ª compra de ração o PetLembra não estima a recompra. Assim que a 2ª compra entra,
            ele aprende o ritmo do bicho e passa a lembrar quando chamar.
          </Aviso>

          <div class="w-full rounded-plaqueta border-2 border-tinta bg-giz p-3">
            <p class="font-texto text-xs font-bold uppercase tracking-wide text-tinta/60">
              Mensagem pronta
            </p>
            <p class="mt-1 font-texto text-sm text-tinta">{{ mensagem }}</p>
          </div>

          <p class="font-texto text-xs text-tinta/70">Nada é enviado sem uma pessoa revisar.</p>
        </div>
      </section>

      <!-- Como funciona: três cenas desenhadas. -->
      <section class="flex flex-col gap-6">
        <div class="flex flex-col gap-1">
          <h2 class="font-titulo text-2xl font-bold tracking-tight sm:text-3xl">Como funciona</h2>
          <p class="font-texto text-tinta/70">Três passos, do balcão até o cliente voltar.</p>
        </div>

        <ol class="grid gap-6 md:grid-cols-3">
          <li class="flex flex-col gap-3 rounded-plaqueta border-2 border-tinta bg-giz p-5">
            <div class="flex items-center gap-3">
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-indigo font-titulo text-base font-bold text-giz"
                aria-hidden="true"
              >
                1
              </span>
              <h3 class="font-titulo text-lg font-bold">Registrar a venda</h3>
            </div>
            <div class="flex items-center gap-3" aria-hidden="true">
              <span
                class="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-indigo [&>svg]:h-9 [&>svg]:w-9"
              >
                <RostoAnimal especie="Cão" cor="#f7f6fd" detalhe="#1d1442" />
              </span>
              <div class="flex flex-1 flex-col gap-1.5">
                <span class="h-2.5 w-4/5 rounded-pilula bg-tinta/25"></span>
                <span class="h-2.5 w-3/5 rounded-pilula bg-tinta/25"></span>
                <span class="h-2.5 w-2/5 rounded-pilula bg-tinta/25"></span>
              </div>
            </div>
            <p class="font-texto text-sm text-tinta/75">
              A loja anota o cliente, o bicho e o produto, com a data da compra.
            </p>
          </li>

          <li class="flex flex-col gap-3 rounded-plaqueta border-2 border-tinta bg-menta p-5">
            <div class="flex items-center gap-3">
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-indigo font-titulo text-base font-bold text-giz"
                aria-hidden="true"
              >
                2
              </span>
              <h3 class="font-titulo text-lg font-bold">Fila do dia</h3>
            </div>
            <div class="relative mt-1 pt-4" aria-hidden="true">
              <span class="absolute inset-x-0 top-0 h-1.5 rounded-pilula bg-tinta/30"></span>
              <div class="relative flex items-start justify-between">
                <span
                  class="inline-flex h-12 w-12 items-center justify-center rounded-pilula border-2 border-tinta bg-coral [&>svg]:h-8 [&>svg]:w-8"
                >
                  <RostoAnimal especie="Gato" cor="#1d1442" detalhe="#f7f6fd" />
                </span>
                <span
                  class="inline-flex h-12 w-12 items-center justify-center rounded-pilula border-2 border-tinta bg-gema [&>svg]:h-8 [&>svg]:w-8"
                >
                  <RostoAnimal especie="Cão" cor="#1d1442" detalhe="#f7f6fd" />
                </span>
                <span
                  class="inline-flex h-12 w-12 items-center justify-center rounded-pilula border-2 border-tinta bg-menta [&>svg]:h-8 [&>svg]:w-8"
                >
                  <RostoAnimal especie="Coelho" cor="#1d1442" detalhe="#f7f6fd" />
                </span>
              </div>
            </div>
            <p class="font-texto text-sm text-tinta/75">
              O produto pendura a medalha no varal do dia. Os atrasados aparecem na frente.
            </p>
          </li>

          <li class="flex flex-col gap-3 rounded-plaqueta border-2 border-tinta bg-gema p-5">
            <div class="flex items-center gap-3">
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-indigo font-titulo text-base font-bold text-giz"
                aria-hidden="true"
              >
                3
              </span>
              <h3 class="font-titulo text-lg font-bold">Chamar e registrar</h3>
            </div>
            <div class="flex flex-col gap-2" aria-hidden="true">
              <div class="max-w-[85%] rounded-plaqueta border-2 border-tinta bg-giz p-2">
                <p class="font-texto text-xs text-tinta">
                  Oi! Passando pra lembrar da ração do Mel.
                </p>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <Selo estado="em_dia" texto="Comprou" />
                <Selo estado="chamar_hoje" texto="Adiou" />
                <Selo estado="neutro" texto="Sem resposta" />
              </div>
            </div>
            <p class="font-texto text-sm text-tinta/75">
              A atendente envia a mensagem pronta no WhatsApp e registra o resultado.
            </p>
          </li>
        </ol>
      </section>

      <!-- Telas do sistema: mockups simplificados (sem capturas de tela). -->
      <section class="flex flex-col gap-6">
        <div class="flex flex-col gap-1">
          <h2 class="font-titulo text-2xl font-bold tracking-tight sm:text-3xl">Telas do sistema</h2>
          <p class="font-texto text-tinta/70">
            Assim a equipe vê o dia de trabalho: a fila em Hoje e o contato com a mensagem.
          </p>
        </div>

        <div class="grid gap-6 md:grid-cols-2">
          <div class="flex flex-col gap-2">
            <div
              class="flex flex-col overflow-hidden rounded-plaqueta border-2 border-tinta bg-giz"
              aria-hidden="true"
            >
              <div class="flex items-center justify-between gap-2 border-b-2 border-tinta bg-indigo px-3 py-2">
                <span class="font-titulo text-sm font-bold text-giz">Hoje</span>
                <span class="font-texto text-[11px] font-semibold text-giz/80">3 a chamar</span>
              </div>
              <div class="flex flex-col gap-3 p-3">
                <div class="grid grid-cols-7 gap-1">
                  <span
                    v-for="n in 7"
                    :key="n"
                    class="h-8 rounded-lg border-2 border-tinta/20 bg-giz"
                    :class="n === 4 ? 'border-tinta bg-gema' : ''"
                  ></span>
                </div>
                <ul class="flex flex-col gap-2">
                  <li
                    class="flex items-center gap-2 rounded-pilula border-2 border-tinta bg-giz px-2 py-1.5"
                  >
                    <span
                      class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-indigo [&>svg]:h-5 [&>svg]:w-5"
                    >
                      <RostoAnimal especie="Gato" cor="#f7f6fd" detalhe="#1d1442" />
                    </span>
                    <span class="font-texto text-xs font-semibold text-tinta">Simba · Ração</span>
                    <span class="ml-auto"><Selo estado="atrasado" /></span>
                  </li>
                  <li
                    class="flex items-center gap-2 rounded-pilula border-2 border-tinta bg-giz px-2 py-1.5"
                  >
                    <span
                      class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-indigo [&>svg]:h-5 [&>svg]:w-5"
                    >
                      <RostoAnimal especie="Cão" cor="#f7f6fd" detalhe="#1d1442" />
                    </span>
                    <span class="font-texto text-xs font-semibold text-tinta">Mel · Vacina</span>
                    <span class="ml-auto"><Selo estado="chamar_hoje" /></span>
                  </li>
                  <li
                    class="flex items-center gap-2 rounded-pilula border-2 border-tinta bg-giz px-2 py-1.5"
                  >
                    <span
                      class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-indigo [&>svg]:h-5 [&>svg]:w-5"
                    >
                      <RostoAnimal especie="Coelho" cor="#f7f6fd" detalhe="#1d1442" />
                    </span>
                    <span class="font-texto text-xs font-semibold text-tinta">Nino · Antipulgas</span>
                    <span class="ml-auto"><Selo estado="em_dia" /></span>
                  </li>
                </ul>
              </div>
            </div>
            <p class="font-texto text-sm text-tinta/70">
              <span class="font-titulo font-semibold">Hoje</span> — o varal do dia com a régua da
              semana e quem já está atrasado.
            </p>
          </div>

          <div class="flex flex-col gap-2">
            <div
              class="flex flex-col overflow-hidden rounded-plaqueta border-2 border-tinta bg-giz"
              aria-hidden="true"
            >
              <div class="flex items-center justify-between gap-2 border-b-2 border-tinta bg-indigo px-3 py-2">
                <span class="font-titulo text-sm font-bold text-giz">Contato</span>
                <span class="font-texto text-[11px] font-semibold text-giz/80">1 de 1</span>
              </div>
              <div class="flex flex-col gap-3 p-3">
                <div class="flex items-center gap-2">
                  <span
                    class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-indigo [&>svg]:h-6 [&>svg]:w-6"
                  >
                    <RostoAnimal especie="Cão" cor="#f7f6fd" detalhe="#1d1442" />
                  </span>
                  <div class="min-w-0">
                    <p class="font-titulo text-sm font-bold leading-tight">Mel</p>
                    <p class="font-texto text-xs text-tinta/60">Ração 15 kg · chamar hoje</p>
                  </div>
                </div>
                <div class="rounded-plaqueta border-2 border-tinta bg-giz p-2">
                  <p class="font-texto text-xs text-tinta">
                    Oi! A ração do Mel já deve estar no fim. Quer que eu separe a reposição?
                  </p>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <Selo estado="neutro" texto="Respondeu" />
                  <Selo estado="em_dia" texto="Comprou" />
                  <Selo estado="chamar_hoje" texto="Adiou" />
                  <Selo estado="atrasado" texto="Não quer mais" />
                </div>
              </div>
            </div>
            <p class="font-texto text-sm text-tinta/70">
              <span class="font-titulo font-semibold">Contato</span> — a mensagem pronta e o
              resultado da conversa em um toque.
            </p>
          </div>
        </div>
      </section>

      <!-- Planos. -->
      <section class="flex flex-col gap-4">
        <div class="flex flex-col gap-1">
          <h2 class="font-titulo text-2xl font-bold tracking-tight sm:text-3xl">Planos</h2>
          <p class="font-texto text-tinta/70">
            {{ DIAS_TESTE_GRATIS }} dias grátis para testar, sem cobrança durante o teste.
          </p>
        </div>

        <div class="grid gap-6 md:grid-cols-2">
          <div
            v-for="plano in LISTA_PLANOS"
            :key="plano.id"
            class="flex flex-col gap-3 rounded-plaqueta border-2 border-tinta p-6"
            :class="plano.destaque ? 'bg-indigo text-giz' : 'bg-giz text-tinta'"
          >
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-titulo text-xl font-bold">{{ plano.nome }}</h3>
              <span
                v-if="plano.destaque"
                class="rounded-pilula border-2 border-giz px-2.5 py-0.5 font-texto text-xs font-bold text-giz"
              >
                Mais indicado
              </span>
            </div>
            <p class="font-titulo text-3xl font-bold">
              {{ formatarValor(plano.valor) }}
              <span
                class="font-texto text-sm font-medium"
                :class="plano.destaque ? 'text-giz/80' : 'text-tinta/70'"
              >
                /mês
              </span>
            </p>
            <p
              class="font-texto text-sm"
              :class="plano.destaque ? 'text-giz/85' : 'text-tinta/75'"
            >
              {{ plano.descricao }}
            </p>
            <Botao variante="secundario" largura-total @click="irParaCadastro">
              Começar no {{ plano.nome }}
            </Botao>
          </div>
        </div>

        <p class="font-texto text-xs text-tinta/60">
          Valores provisórios, sujeitos a confirmação.
        </p>
      </section>

      <!-- Chamada final. -->
      <section
        class="flex flex-col items-center gap-5 rounded-plaqueta border-2 border-tinta bg-gema p-6 text-center sm:p-10"
      >
        <h2 class="max-w-xl font-titulo text-2xl font-bold tracking-tight sm:text-3xl">
          Pendure a primeira medalha hoje
        </h2>
        <p class="max-w-prose font-texto text-tinta/80">
          Crie a loja em poucos minutos, cadastre um produto e veja a fila do dia aparecer sozinha.
        </p>

        <div class="flex flex-wrap items-center justify-center gap-3">
          <Botao @click="irParaCadastro">Criar loja</Botao>
          <Botao variante="fantasma" @click="irParaEntrar">Entrar</Botao>
          <a
            v-if="whatsapp"
            :href="whatsapp"
            target="_blank"
            rel="noopener"
            class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pilula border-2 border-tinta px-5 py-2 font-texto text-sm font-semibold text-tinta transition-colors hover:bg-tinta/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
          >
            Falar no WhatsApp
          </a>
        </div>
      </section>
    </main>

    <footer class="border-t-2 border-tinta/15 py-6">
      <div class="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4">
        <p class="flex items-center gap-2 font-titulo text-sm font-bold">
          <span
            class="grid h-7 w-7 place-items-center rounded-pilula border-2 border-tinta bg-gema text-xs font-bold text-tinta"
            aria-hidden="true"
          >
            P
          </span>
          PetLembra
        </p>
        <nav class="flex gap-4 font-texto text-sm font-semibold">
          <NuxtLink
            to="/entrar"
            class="rounded-sm text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta"
          >
            Entrar
          </NuxtLink>
          <NuxtLink
            to="/cadastro"
            class="rounded-sm text-indigo underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta"
          >
            Criar loja
          </NuxtLink>
        </nav>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* A medalha entra pendurada no varal quando a escolha muda. */
.plq-enter-active,
.plq-leave-active {
  transform-origin: top center;
}

.plq-enter-active {
  transition:
    opacity 0.35s ease-out,
    transform 0.35s ease-out;
}

.plq-leave-active {
  transition:
    opacity 0.2s ease-in,
    transform 0.2s ease-in;
}

.plq-enter-from {
  opacity: 0;
  transform: translateY(-12px) rotate(-5deg);
}

.plq-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
