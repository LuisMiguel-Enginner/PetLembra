<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Plaqueta from '~/components/Plaqueta.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { useContatoPendente } from '~/composables/useContatoPendente'
import { useSessao } from '~/composables/useSessao'
import { ErroApi } from '~/lib/api/client'
import { formatarDataCompleta } from '~/utils/datas'
import {
  DIAS_ADIAMENTO,
  RESULTADOS_CONTATO,
  type DiasAdiamento,
  type ItemFila,
  type ResultadoContato
} from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const rota = useRoute()
const cicloId = rota.params.cicloId as string
const api = useApi()
const { loja } = useSessao()
const { item: itemPendente, limpar } = useContatoPendente()

const {
  data: fila,
  pending: carregandoFila,
  error: erroFila
} = await useAsyncData(`contato-fila-${cicloId}`, () => api.buscarFila())
const {
  data: contatos,
  pending: carregandoContatos,
  error: erroContatos,
  refresh: refreshContatos
} = await useAsyncData(`contatos-${cicloId}`, () => api.listarContatos(cicloId))

/** Prefere o item capturado na tela Hoje; senão, procura na fila do dia. */
const item = computed<ItemFila | null>(() => {
  if (itemPendente.value && itemPendente.value.ciclo.id === cicloId) return itemPendente.value
  return (fila.value?.itens ?? []).find((i) => i.ciclo.id === cicloId) ?? null
})

const mensagem = ref('')

watch(
  item,
  (novo) => {
    if (novo && !mensagem.value) {
      mensagem.value = `Olá, ${novo.tutor.nome}! Aqui é da ${
        loja.value?.nome ?? 'nossa loja'
      }. Já faz um tempo desde a última compra de ${novo.produto.nome} para o ${
        novo.animal.nome
      }. Quer que eu separe para retirada?`
    }
  },
  { immediate: true }
)

const historico = computed(() => contatos.value ?? [])
const proximaTentativa = computed(() => historico.value.length + 1)

const rotuloResultado: Record<string, string> = {
  [RESULTADOS_CONTATO.RESPONDEU]: 'Respondeu',
  [RESULTADOS_CONTATO.COMPROU]: 'Comprou',
  [RESULTADOS_CONTATO.SEM_RESPOSTA]: 'Sem resposta',
  [RESULTADOS_CONTATO.ADIADO]: 'Adiado',
  [RESULTADOS_CONTATO.PARAR]: 'Parou de avisar'
}

const corBase = computed(() => loja.value?.corBase ?? '#3d2fd1')
const corAcao = computed(() => loja.value?.corAcao ?? '#ffc233')

const salvando = ref(false)
const erro = ref('')
const mostrarAdiamento = ref(false)

function irParaHoje() {
  return navigateTo('/')
}

async function abrirWhatsapp() {
  if (!item.value) return
  erro.value = ''
  try {
    const { link } = await api.gerarLinkWhatsapp({
      telefone: item.value.tutor.telefone,
      mensagem: mensagem.value
    })
    window.open(link, '_blank', 'noopener,noreferrer')
  } catch (e) {
    erro.value = e instanceof ErroApi ? e.message : 'Não foi possível abrir o WhatsApp.'
  }
}

async function registrar(resultado: ResultadoContato, adiadoDias?: DiasAdiamento) {
  if (!item.value) return
  salvando.value = true
  erro.value = ''
  try {
    await api.registrarContato({
      cicloId,
      resultado,
      mensagem: mensagem.value.trim() || undefined,
      adiadoDias
    })
    limpar()
    await irParaHoje()
  } catch (e) {
    erro.value = e instanceof ErroApi ? e.message : 'Não foi possível registrar o contato.'
    await refreshContatos()
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <NuxtLink
      to="/"
      class="inline-flex min-h-[44px] w-fit items-center gap-1 font-texto text-sm font-semibold text-tinta/70 hover:text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
    >
      ← Hoje
    </NuxtLink>

    <EstadoBicho v-if="carregandoFila" tom="carregando" titulo="Carregando o contato…" />

    <EstadoBicho v-else-if="erroFila" tom="erro" titulo="Não foi possível carregar o contato">
      {{ erroFila.message }}
    </EstadoBicho>

    <EstadoBicho
      v-else-if="!item"
      especie="gato"
      tom="erro"
      titulo="Contato não encontrado"
    >
      Esta plaqueta pode já ter sido chamada, adiada ou saído da fila. Abra a tela Hoje para ver a
      fila atual.
      <template #acao>
        <Botao @click="irParaHoje">Ir para Hoje</Botao>
      </template>
    </EstadoBicho>

    <template v-else>
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <h1 class="font-titulo text-3xl font-bold tracking-tight">{{ item.animal.nome }}</h1>
          <p class="mt-1 font-texto text-sm text-tinta/70">
            Tutor: {{ item.tutor.nome }} · {{ item.tutor.telefone }}
          </p>
          <p class="font-texto text-sm text-tinta/60">
            {{ item.produto.nome }} · contato previsto em
            {{ formatarDataCompleta(item.dataContato) }}
          </p>
        </div>
        <Selo estado="neutro" :texto="`Tentativa ${proximaTentativa} de 3`" />
      </header>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <section class="flex flex-col gap-5">
          <h2 class="font-titulo text-lg font-semibold">Conversa</h2>

          <!-- Balão da loja: a conversa fica à direita, com bico no canto inferior. -->
          <div class="flex flex-col items-end gap-1">
            <span class="font-texto text-xs text-tinta/70">Mensagem da loja</span>
            <div class="w-full sm:max-w-md">
              <label for="contato-mensagem" class="sr-only">Texto da mensagem</label>
              <textarea
                id="contato-mensagem"
                v-model="mensagem"
                rows="4"
                class="w-full resize-y rounded-plaqueta rounded-br-none border-2 border-tinta bg-menta px-4 py-3 font-texto text-tinta placeholder:text-tinta/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 focus-visible:ring-offset-giz"
              />
            </div>
            <span class="font-texto text-xs text-tinta/70">Para {{ item.tutor.nome }}</span>
          </div>

          <p class="font-texto text-sm text-tinta/60">
            Revise o texto: ele abre o WhatsApp com a mensagem pronta para envio.
          </p>

          <Botao
            variante="secundario"
            largura-total
            class="sm:w-fit"
            :desabilitado="!mensagem.trim()"
            @click="abrirWhatsapp"
          >
            Abrir WhatsApp
          </Botao>

          <Aviso v-if="erro" tipo="erro">{{ erro }}</Aviso>

          <div class="flex flex-col gap-2">
            <h3 class="font-titulo text-base font-semibold">O que aconteceu?</h3>
            <div class="grid gap-2 sm:grid-cols-2">
              <Botao
                variante="fantasma"
                largura-total
                :desabilitado="salvando"
                @click="registrar(RESULTADOS_CONTATO.RESPONDEU)"
              >
                Respondeu
              </Botao>
              <Botao
                variante="primario"
                largura-total
                :desabilitado="salvando"
                @click="registrar(RESULTADOS_CONTATO.COMPROU)"
              >
                Comprou
              </Botao>
              <Botao
                variante="fantasma"
                largura-total
                :desabilitado="salvando"
                @click="registrar(RESULTADOS_CONTATO.SEM_RESPOSTA)"
              >
                Sem resposta
              </Botao>
              <Botao
                variante="fantasma"
                largura-total
                :desabilitado="salvando"
                @click="mostrarAdiamento = !mostrarAdiamento"
              >
                Adiar
              </Botao>
            </div>

            <div
              v-if="mostrarAdiamento"
              class="flex flex-wrap items-center gap-2 rounded-plaqueta border-2 border-tinta bg-giz p-3"
            >
              <span class="font-texto text-sm text-tinta/70">Chamar de novo em:</span>
              <Botao
                v-for="dias in DIAS_ADIAMENTO"
                :key="dias"
                variante="fantasma"
                :desabilitado="salvando"
                @click="registrar(RESULTADOS_CONTATO.ADIADO, dias)"
              >
                {{ dias }} {{ dias === 1 ? 'dia' : 'dias' }}
              </Botao>
            </div>

            <Botao
              variante="perigo"
              largura-total
              class="sm:w-fit"
              :desabilitado="salvando"
              @click="registrar(RESULTADOS_CONTATO.PARAR)"
            >
              Parar de avisar este cliente
            </Botao>
          </div>
        </section>

        <aside class="flex flex-col gap-5">
          <Plaqueta
            :nome="item.animal.nome"
            :especie="item.animal.especie"
            :estado="item.estadoPlaqueta"
            :progresso="item.ciclo.progresso"
            :produto="item.produto.nome"
            :data-contato="formatarDataCompleta(item.dataContato)"
            :cor-base="corBase"
            :cor-acao="corAcao"
            tamanho="md"
            class="mx-auto"
          />

          <div class="flex flex-col gap-3">
            <h2 class="font-titulo text-base font-semibold">Histórico</h2>
            <p v-if="carregandoContatos" class="font-texto text-sm text-tinta/60">
              Carregando o histórico…
            </p>
            <Aviso v-else-if="erroContatos" tipo="erro">
              {{ erroContatos.message }}
            </Aviso>
            <p v-else-if="historico.length === 0" class="font-texto text-sm text-tinta/60">
              Ainda sem contatos registrados neste ciclo.
            </p>
            <ul v-else class="flex flex-col gap-2">
              <li
                v-for="contato in historico"
                :key="contato.id"
                class="flex flex-col rounded-plaqueta rounded-bl-none border-2 border-tinta bg-giz px-3 py-2 font-texto text-sm"
              >
                <span class="text-xs text-tinta/60">
                  {{ formatarDataCompleta(contato.dataContato) }}
                </span>
                <span class="font-titulo font-semibold">
                  {{ contato.resultado ? rotuloResultado[contato.resultado] : '—' }}
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>
