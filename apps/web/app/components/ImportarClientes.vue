<script setup lang="ts">
import { ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import type { criarClienteApi } from '~/lib/api/client'
import { ErroApi } from '~/lib/api/client'
import type { PreviaImportacao, ResultadoImportacao } from '@petlembra/shared'

type ClienteImportacao = Pick<
  ReturnType<typeof criarClienteApi>,
  'previaImportacao' | 'confirmarImportacao'
>

const props = defineProps<{ cliente: ClienteImportacao }>()
const emit = defineEmits<{ voltar: []; concluir: [] }>()

const arquivo = ref<File | null>(null)
const entradaArquivo = ref<HTMLInputElement | null>(null)
const previa = ref<PreviaImportacao | null>(null)
const resultado = ref<ResultadoImportacao | null>(null)
const erro = ref('')
const processando = ref(false)
let chaveConfirmacao = ''

function limpar() {
  previa.value = null
  resultado.value = null
  erro.value = ''
  chaveConfirmacao = ''
}

function aoEscolherArquivo(evento: Event) {
  const entrada = evento.target as HTMLInputElement
  arquivo.value = entrada.files?.[0] ?? null
  limpar()
}

function escolherOutroArquivo() {
  limpar()
  arquivo.value = null
  if (entradaArquivo.value) entradaArquivo.value.value = ''
}

function mensagemErro(valor: unknown, padrao: string): string {
  return valor instanceof ErroApi ? valor.message : padrao
}

async function analisarArquivo() {
  if (!arquivo.value) return

  erro.value = ''
  previa.value = null
  resultado.value = null
  processando.value = true
  try {
    const conteudo = (await arquivo.value.text()).replace(/^\uFEFF/, '')
    const chavePrevia = crypto.randomUUID()
    chaveConfirmacao = crypto.randomUUID()
    previa.value = await props.cliente.previaImportacao({ csv: conteudo }, chavePrevia)
  } catch (falha) {
    erro.value = mensagemErro(falha, 'Não foi possível analisar o arquivo CSV.')
  } finally {
    processando.value = false
  }
}

async function confirmar() {
  if (!previa.value || previa.value.linhasValidas.length === 0) return

  erro.value = ''
  processando.value = true
  try {
    resultado.value = await props.cliente.confirmarImportacao(
      { confirmar: true, linhas: previa.value.linhasValidas },
      chaveConfirmacao
    )
  } catch (falha) {
    erro.value = mensagemErro(falha, 'Não foi possível concluir a importação.')
  } finally {
    processando.value = false
  }
}
</script>

<template>
  <section class="flex flex-col gap-4 rounded-plaqueta bg-white p-5 shadow-plq">
    <template v-if="resultado">
      <Aviso tipo="sucesso" titulo="Importação concluída">
        {{ resultado.comprasImportadas }}
        {{ resultado.comprasImportadas === 1 ? 'compra importada' : 'compras importadas' }} e
        {{ resultado.comprasIgnoradas }}
        {{
          resultado.comprasIgnoradas === 1 ? 'já existente ignorada' : 'já existentes ignoradas'
        }}.
      </Aviso>

      <dl class="grid gap-3 font-texto text-sm sm:grid-cols-2">
        <div>
          <dt class="text-tinta/70">Tutores criados</dt>
          <dd class="font-semibold">{{ resultado.tutoresCriados }}</dd>
        </div>
        <div>
          <dt class="text-tinta/70">Animais criados</dt>
          <dd class="font-semibold">{{ resultado.animaisCriados }}</dd>
        </div>
        <div>
          <dt class="text-tinta/70">Produtos criados</dt>
          <dd class="font-semibold">{{ resultado.produtosCriados }}</dd>
        </div>
      </dl>

      <div class="flex justify-between gap-2">
        <Botao variante="fantasma" @click="emit('voltar')">Voltar</Botao>
        <Botao @click="emit('concluir')">Concluir e ir para o painel</Botao>
      </div>
    </template>

    <template v-else>
      <p class="font-texto text-sm text-tinta/70">
        Envie um arquivo CSV com as colunas
        <code class="break-words">tutor, telefone, animal, produto, tipo, dataCompra</code>. A
        coluna <code>duracaoDias</code> é opcional. Aceitamos vírgula ou ponto e vírgula como
        separador; salve o arquivo em UTF-8.
      </p>

      <div class="flex flex-col gap-1.5">
        <label for="arquivo-clientes" class="font-texto text-sm font-medium text-tinta">
          Planilha CSV
        </label>
        <input
          id="arquivo-clientes"
          ref="entradaArquivo"
          type="file"
          accept=".csv,text/csv"
          :disabled="processando"
          class="min-h-[44px] w-full rounded-plaqueta border border-tinta/20 bg-white px-3 py-2 font-texto text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-verde disabled:cursor-not-allowed disabled:opacity-60"
          @change="aoEscolherArquivo"
        />
      </div>

      <Aviso v-if="erro" tipo="erro" titulo="Não foi possível importar">
        {{ erro }}
      </Aviso>

      <template v-if="previa">
        <Aviso v-if="previa.erros.length" tipo="atencao" titulo="Confira as linhas com erro">
          As linhas válidas podem ser importadas; as linhas abaixo serão ignoradas.
        </Aviso>
        <Aviso
          v-else-if="previa.linhasValidas.length === 0"
          tipo="atencao"
          titulo="Nenhuma compra encontrada"
        >
          O arquivo não contém linhas de compra para importar.
        </Aviso>
        <p v-else class="font-texto text-sm font-medium">
          {{ previa.linhasValidas.length }} de {{ previa.totalLinhas }} linhas prontas para
          importar.
        </p>

        <ul v-if="previa.linhasValidas.length" class="flex max-h-64 flex-col gap-2 overflow-y-auto">
          <li
            v-for="(linha, indice) in previa.linhasValidas"
            :key="`${linha.telefone}-${linha.animal}-${indice}`"
            class="rounded-plaqueta border border-tinta/15 p-3 font-texto text-sm"
          >
            <p class="font-semibold">{{ linha.tutor }} — {{ linha.telefone }}</p>
            <p>{{ linha.animal }} · {{ linha.produto }} · {{ linha.dataCompra }}</p>
          </li>
        </ul>

        <ul v-if="previa.erros.length" class="flex flex-col gap-2">
          <li
            v-for="item in previa.erros"
            :key="`${item.linha}-${item.campo ?? ''}`"
            class="rounded-plaqueta border border-telha/40 bg-coral/30 p-3 font-texto text-sm"
          >
            Linha {{ item.linha }}<span v-if="item.campo"> ({{ item.campo }})</span>:
            {{ item.mensagem }}
          </li>
        </ul>
      </template>

      <div class="flex flex-wrap justify-between gap-2">
        <Botao variante="fantasma" :desabilitado="processando" @click="emit('voltar')">
          Voltar
        </Botao>
        <div class="flex flex-wrap justify-end gap-2">
          <Botao
            v-if="!previa"
            :desabilitado="!arquivo"
            :carregando="processando"
            @click="analisarArquivo"
          >
            Analisar planilha
          </Botao>
          <Botao
            v-if="previa && previa.linhasValidas.length > 0"
            :carregando="processando"
            @click="confirmar"
          >
            Importar {{ previa.linhasValidas.length }} compra<span
              v-if="previa.linhasValidas.length !== 1"
              >s</span
            >
          </Botao>
          <Botao
            v-if="previa"
            variante="secundario"
            :desabilitado="processando"
            @click="escolherOutroArquivo"
          >
            Escolher outro arquivo
          </Botao>
        </div>
      </div>
    </template>
  </section>
</template>
