<script setup lang="ts">
import { beneficiosDoPlano } from '~/utils/planos'
import Logo from '~/components/Logo.vue'
import { computed, ref } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { PLANOS, VALOR_PLANOS } from '@petlembra/shared'
import {
  compararDatas,
  estadoPlaqueta,
  formatarDataCompleta,
  hojeSaoPaulo,
  somarDias
} from '~/utils/datas'

definePageMeta({ layout: false, publica: true })

const config = useRuntimeConfig()
const hoje = hojeSaoPaulo()

/* ----- Demonstração: escolher produto e data da compra ----- */
const PRODUTOS_DEMO = [
  { id: 'vermifugo', nome: 'Vermífugo', duracaoDias: 90 },
  { id: 'vacina', nome: 'Vacina V10', duracaoDias: 365 },
  { id: 'antipulgas', nome: 'Antipulgas', duracaoDias: 30 }
] as const

const ANTECEDENCIA_DIAS = 3
const ANIMAL_DEMO = 'Mel'

const produtoId = ref<string>(PRODUTOS_DEMO[0].id)
const compra = ref(hoje)

const produto = computed(
  () => PRODUTOS_DEMO.find((item) => item.id === produtoId.value) ?? PRODUTOS_DEMO[0]
)

const vencimento = computed(() => somarDias(compra.value, produto.value.duracaoDias))
const dataContato = computed(() => {
  const candidato = somarDias(vencimento.value, -ANTECEDENCIA_DIAS)
  // O contato nunca acontece antes da data da compra.
  return compararDatas(candidato, compra.value) < 0 ? compra.value : candidato
})
const estado = computed(() => estadoPlaqueta(dataContato.value, hoje))

function diasEntre(inicio: string, fim: string): number {
  return Math.round((Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000)
}

const progresso = computed(() => {
  const total = diasEntre(compra.value, vencimento.value)
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, diasEntre(compra.value, hoje) / total))
})

const mensagem = computed(
  () =>
    `Oi! Aqui é da Sua Loja. Está chegando a hora de repetir ${produto.value.nome.toLowerCase()} da ${ANIMAL_DEMO}. Quer que eu separe?`
)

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
  <div class="min-h-dvh bg-nevoa text-tinta">
    <header class="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4">
      <Logo />
      <nav class="flex items-center gap-2">
        <Botao variante="fantasma" @click="irParaEntrar">Entrar</Botao>
        <Botao @click="irParaCadastro">Criar loja</Botao>
      </nav>
    </header>

    <main class="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 pb-20">
      <!-- Topo: a demonstração é a primeira coisa que o visitante vê. -->
      <section class="grid gap-8 md:grid-cols-2 md:items-center">
        <div class="flex flex-col gap-4">
          <h1 class="font-titulo text-4xl font-bold tracking-tight sm:text-5xl">
            Avisa a loja quando chamar cada cliente de volta
          </h1>
          <p class="font-texto text-base text-tinta/70">
            O PetLembra calcula quando o produto do cliente vai acabar e monta a fila do dia.
            A atendente só precisa chamar no WhatsApp. Experimente:
          </p>

          <div class="flex flex-col gap-4 rounded-plaqueta bg-white p-4 shadow-plq">
            <div class="flex flex-col gap-1.5">
              <label for="demo-produto" class="font-texto text-sm font-medium text-tinta">
                Produto
              </label>
              <select
                id="demo-produto"
                v-model="produtoId"
                class="min-h-[44px] rounded-plaqueta border border-tinta/20 bg-white px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
              >
                <option v-for="item in PRODUTOS_DEMO" :key="item.id" :value="item.id">
                  {{ item.nome }}
                </option>
              </select>
            </div>

            <Campo v-model="compra" rotulo="Data da compra" tipo="date" />
          </div>
        </div>

        <div class="flex flex-col items-center gap-4 rounded-plaqueta bg-verde p-6 text-nevoa shadow-plq">
          <Plaqueta
            :nome="ANIMAL_DEMO"
            :estado="estado"
            :progresso="progresso"
            :produto="produto.nome"

            tamanho="lg"
          />
          <p class="font-texto text-sm text-nevoa/80">
            Quando chamar:
            <span class="font-titulo font-semibold text-lima">
              {{ formatarDataCompleta(dataContato) }}
            </span>
          </p>

          <div class="w-full rounded-plaqueta bg-nevoa/10 p-3">
            <p class="font-texto text-xs text-nevoa/70">Mensagem pronta</p>
            <p class="mt-1 font-texto text-sm text-nevoa">{{ mensagem }}</p>
          </div>
          <p class="font-texto text-xs text-nevoa/60">Nada é enviado sem uma pessoa revisar.</p>
        </div>
      </section>

      <!-- Como funciona -->
      <section class="flex flex-col gap-4">
        <h2 class="font-titulo text-2xl font-bold tracking-tight">Como funciona</h2>
        <ol class="flex flex-col divide-y divide-tinta/10 border-y border-tinta/10">
          <li class="flex gap-4 py-4">
            <span class="font-titulo text-2xl font-bold text-verde">1</span>
            <p class="font-texto text-tinta/80">
              A loja registra a venda: o cliente, o animal e o produto, com a data da compra.
            </p>
          </li>
          <li class="flex gap-4 py-4">
            <span class="font-titulo text-2xl font-bold text-verde">2</span>
            <p class="font-texto text-tinta/80">
              O PetLembra estima quando o produto vai acabar e monta a fila do dia, com os
              atrasados na frente.
            </p>
          </li>
          <li class="flex gap-4 py-4">
            <span class="font-titulo text-2xl font-bold text-verde">3</span>
            <p class="font-texto text-tinta/80">
              A atendente chama no WhatsApp com a mensagem pronta e registra o resultado:
              respondeu, comprou, adiou ou não quer mais.
            </p>
          </li>
        </ol>
      </section>

      <!-- Preço -->
      <section class="flex flex-col gap-4 rounded-plaqueta bg-verde p-6 text-nevoa shadow-plq">
        <h2 class="font-titulo text-2xl font-bold tracking-tight">Preço</h2>
        <p class="font-texto text-nevoa/80">
          Planos de {{ formatarValor(VALOR_PLANOS[PLANOS.ESSENCIAL]) }} a
          {{ formatarValor(VALOR_PLANOS[PLANOS.PRO]) }} por mês.
        </p>
        <ul class="flex flex-col gap-1 font-texto text-sm text-nevoa/80">
          <li>
            <strong>Essencial — {{ formatarValor(VALOR_PLANOS[PLANOS.ESSENCIAL]) }} por mês</strong>
            <ul class="list-disc pl-5">
              <li v-for="item in beneficiosDoPlano(PLANOS.ESSENCIAL)" :key="item">{{ item }}</li>
            </ul>
          </li>
          <li>
            <strong>Pro — {{ formatarValor(VALOR_PLANOS[PLANOS.PRO]) }} por mês</strong>
            <ul class="list-disc pl-5">
              <li v-for="item in beneficiosDoPlano(PLANOS.PRO)" :key="item">{{ item }}</li>
            </ul>
          </li>
        </ul>
        <p class="font-texto text-xs text-nevoa/60">
          Teste grátis por 3 dias. Cobrança mensal.
        </p>

        <div class="mt-2 flex flex-wrap gap-3">
          <Botao variante="secundario" @click="irParaCadastro">Criar loja</Botao>
          <a
            v-if="whatsapp"
            :href="whatsapp"
            target="_blank"
            rel="noopener"
            class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pilula border border-nevoa/40 px-5 py-2 font-texto text-sm font-medium text-nevoa transition-colors hover:border-nevoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lima"
          >
            Falar no WhatsApp
          </a>
        </div>
      </section>
    </main>

    <footer class="border-t border-tinta/10 py-6">
      <div class="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4">
        <p class="font-texto text-sm text-tinta/60">PetLembra</p>
        <nav class="flex gap-4 font-texto text-sm">
          <NuxtLink
            to="/entrar"
            class="rounded-sm text-verde underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
          >
            Entrar
          </NuxtLink>
          <NuxtLink
            to="/cadastro"
            class="rounded-sm text-verde underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde"
          >
            Criar loja
          </NuxtLink>
        </nav>
      </div>
    <nav class="flex flex-wrap justify-center gap-4 py-2 text-sm">
        <NuxtLink to="/termos" class="underline">Termos de uso</NuxtLink>
        <NuxtLink to="/privacidade" class="underline">Política de privacidade</NuxtLink>
      </nav>
    </footer>
  </div>
</template>
