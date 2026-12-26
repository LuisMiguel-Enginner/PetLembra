<script setup lang="ts">
import AcoesTutor from '~/components/AcoesTutor.vue'
import { computed, reactive, ref, watch } from 'vue'
import RostoAnimal from '~/components/RostoAnimal.vue'
import EstadoBicho from '~/components/EstadoBicho.vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import Selo from '~/components/ui/Selo.vue'
import { useApi } from '~/composables/useApi'
import { camposDoErro, ErroApi } from '~/lib/api/client'
import { PORTES, SEXOS_ANIMAL, type Animal, type Tutor } from '@petlembra/shared'

definePageMeta({ layout: 'padrao' })

const api = useApi()

const termo = ref('')
const termoAplicado = ref('')
const pagina = ref(1)

const { data, pending, error, refresh } = await useAsyncData(
  'tutores',
  () => api.listarTutores({ pagina: pagina.value, termo: termoAplicado.value || undefined }),
  { watch: [pagina, termoAplicado] }
)

const tutores = computed(() => data.value?.itens ?? [])
const totalPaginas = computed(() => data.value?.totalPaginas ?? 1)

function buscar() {
  pagina.value = 1
  termoAplicado.value = termo.value.trim()
}

/* ----- Animais por tutor (miniaturas na lista e expansão) ----- */
const abertos = ref<Record<string, boolean>>({})
const animais = ref<Record<string, Animal[]>>({})
const carregandoAnimais = ref<Record<string, boolean>>({})
const erroAnimais = ref<Record<string, string>>({})

async function recarregarAnimais(tutorId: string) {
  animais.value[tutorId] = await api.listarAnimais({ tutorId })
}

/** Busca, em paralelo, os animais de cada tutor listado que ainda não foi carregado. */
async function carregarMiniaturas(ids: string[]) {
  await Promise.all(
    ids.map(async (tutorId) => {
      if (animais.value[tutorId] || carregandoAnimais.value[tutorId]) return
      carregandoAnimais.value[tutorId] = true
      erroAnimais.value[tutorId] = ''
      try {
        await recarregarAnimais(tutorId)
      } catch (erro) {
        // Falha silenciosa: a miniatura mostra "—" quando não dá para carregar.
        erroAnimais.value[tutorId] =
          erro instanceof ErroApi ? erro.message : 'Não foi possível carregar os animais.'
      } finally {
        carregandoAnimais.value[tutorId] = false
      }
    })
  )
}

// Dispara o carregamento das miniaturas sempre que a lista de tutores muda.
watch(
  tutores,
  (lista) => {
    carregarMiniaturas(lista.map((tutor) => tutor.id))
  },
  { immediate: true }
)

async function alternarAnimais(tutor: Tutor) {
  const aberto = abertos.value[tutor.id] ?? false
  abertos.value[tutor.id] = !aberto
  if (!aberto && !animais.value[tutor.id]) {
    carregandoAnimais.value[tutor.id] = true
    erroAnimais.value[tutor.id] = ''
    try {
      await recarregarAnimais(tutor.id)
    } catch (erro) {
      erroAnimais.value[tutor.id] =
        erro instanceof ErroApi ? erro.message : 'Não foi possível carregar os animais.'
    } finally {
      carregandoAnimais.value[tutor.id] = false
    }
  }
}

/* ----- Cadastro de tutor ----- */
const tutorAberto = ref(false)
const salvandoTutor = ref(false)
const erroTutorGeral = ref('')
const errosTutor = reactive<Record<string, string>>({})
const formTutor = reactive({ nome: '', telefone: '', email: '', consentimento: false })

function abrirNovoTutor() {
  formTutor.nome = ''
  formTutor.telefone = ''
  formTutor.email = ''
  formTutor.consentimento = false
  for (const chave of Object.keys(errosTutor)) delete errosTutor[chave]
  erroTutorGeral.value = ''
  tutorAberto.value = true
}

async function salvarTutor() {
  for (const chave of Object.keys(errosTutor)) delete errosTutor[chave]
  erroTutorGeral.value = ''
  salvandoTutor.value = true
  try {
    await api.criarTutor({
      nome: formTutor.nome.trim(),
      telefone: formTutor.telefone.trim(),
      email: formTutor.email.trim() || undefined,
      consentimento: formTutor.consentimento
    })
    tutorAberto.value = false
    pagina.value = 1
    await refresh()
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(errosTutor, campos)
    if (Object.keys(campos).length === 0) {
      erroTutorGeral.value =
        erro instanceof ErroApi ? erro.message : 'Não foi possível salvar o tutor.'
    }
  } finally {
    salvandoTutor.value = false
  }
}

/* ----- Cadastro de animal ----- */
const animalAberto = ref(false)
const salvandoAnimal = ref(false)
const erroAnimalGeral = ref('')
const errosAnimal = reactive<Record<string, string>>({})
const formAnimal = reactive({
  tutorId: '',
  tutorNome: '',
  nome: '',
  especie: '',
  raca: '',
  porte: '',
  sexo: '',
  nascimento: ''
})

function abrirNovoAnimal(tutor: Tutor) {
  formAnimal.tutorId = tutor.id
  formAnimal.tutorNome = tutor.nome
  formAnimal.nome = ''
  formAnimal.especie = ''
  formAnimal.raca = ''
  formAnimal.porte = ''
  formAnimal.sexo = ''
  formAnimal.nascimento = ''
  for (const chave of Object.keys(errosAnimal)) delete errosAnimal[chave]
  erroAnimalGeral.value = ''
  animalAberto.value = true
}

async function salvarAnimal() {
  for (const chave of Object.keys(errosAnimal)) delete errosAnimal[chave]
  erroAnimalGeral.value = ''
  salvandoAnimal.value = true
  try {
    await api.criarAnimal({
      tutorId: formAnimal.tutorId,
      nome: formAnimal.nome.trim(),
      especie: formAnimal.especie.trim() || undefined,
      raca: formAnimal.raca.trim() || undefined,
      porte: (formAnimal.porte || undefined) as Animal['porte'],
      sexo: (formAnimal.sexo || undefined) as Animal['sexo'],
      nascimento: formAnimal.nascimento || undefined
    })
    abertos.value[formAnimal.tutorId] = true
    await recarregarAnimais(formAnimal.tutorId)
    animalAberto.value = false
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(errosAnimal, campos)
    if (Object.keys(campos).length === 0) {
      erroAnimalGeral.value =
        erro instanceof ErroApi ? erro.message : 'Não foi possível salvar o animal.'
    }
  } finally {
    salvandoAnimal.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="font-titulo text-3xl font-bold tracking-tight">Tutores</h1>
        <p class="mt-1 font-texto text-sm text-tinta/70">Quem compra na sua loja e seus animais.</p>
      </div>
      <Botao @click="abrirNovoTutor">Novo tutor</Botao>
    </header>

    <form class="flex flex-wrap items-end gap-2" @submit.prevent="buscar">
      <div class="min-w-0 flex-1">
        <Campo
          v-model="termo"
          rotulo="Buscar por nome ou telefone"
          inputmode="search"
          placeholder="Ex.: Maria ou 90003"
        />
      </div>
      <Botao tipo="submit" variante="secundario">Buscar</Botao>
    </form>

    <EstadoBicho v-if="error" tom="erro" titulo="Não foi possível carregar os tutores">
      {{ error.message }}
    </EstadoBicho>

    <EstadoBicho v-if="pending" tom="carregando" titulo="Carregando tutores…" />

    <EstadoBicho
      v-else-if="tutores.length === 0"
      especie="gato"
      tom="vazio"
      titulo="Nenhum tutor encontrado"
    >
      Ajuste a busca ou cadastre um novo tutor.
    </EstadoBicho>

    <ul v-else class="flex flex-col gap-4">
      <li
        v-for="tutor in tutores"
        :key="tutor.id"
        class="flex flex-col gap-4 rounded-plaqueta border-2 border-tinta bg-giz p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-titulo text-lg font-bold sm:text-xl">{{ tutor.nome }}</p>
            <p class="font-texto text-sm text-tinta/70">{{ tutor.telefone }}</p>
            <p v-if="tutor.email" class="truncate font-texto text-sm text-tinta/60">
              {{ tutor.email }}
            </p>
          </div>
          <Selo
            :estado="tutor.consentimento ? 'em_dia' : 'neutro'"
            :texto="tutor.consentimento ? 'Avisar: sim' : 'Avisar: não'"
          />
        </div>

        <AcoesTutor :tutor="tutor" @mudou="refresh()" />

        <!-- Animais do tutor em miniatura (mini-medalhas). -->
        <p
          v-if="carregandoAnimais[tutor.id] && !animais[tutor.id]"
          class="font-texto text-sm text-tinta/60"
        >
          Carregando animais…
        </p>
        <ul v-else-if="(animais[tutor.id] ?? []).length > 0" class="flex flex-wrap gap-3">
          <li
            v-for="animal in animais[tutor.id]"
            :key="animal.id"
            class="flex w-16 flex-col items-center gap-1"
          >
            <span
              class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pilula border-2 border-tinta bg-gema [&>svg]:h-8 [&>svg]:w-8"
              aria-hidden="true"
            >
              <RostoAnimal :especie="animal.especie" cor="#14322b" detalhe="#cfa760" />
            </span>
            <span
              class="w-full truncate text-center font-texto text-xs text-tinta"
              :title="animal.nome"
            >
              {{ animal.nome }}
            </span>
          </li>
        </ul>
        <p v-else-if="erroAnimais[tutor.id]" class="font-texto text-sm text-tinta/60">—</p>
        <p v-else class="font-texto text-sm text-tinta/60">Sem animais cadastrados.</p>

        <div class="flex flex-wrap items-center gap-2">
          <Botao variante="fantasma" @click="alternarAnimais(tutor)">
            {{ abertos[tutor.id] ? 'Ocultar animais' : 'Ver animais' }}
          </Botao>
          <Botao variante="fantasma" @click="abrirNovoAnimal(tutor)">Adicionar animal</Botao>
        </div>

        <div v-if="abertos[tutor.id]" class="border-t-2 border-tinta/10 pt-3">
          <p v-if="carregandoAnimais[tutor.id]" class="font-texto text-sm text-tinta/60">
            Carregando animais…
          </p>
          <Aviso v-else-if="erroAnimais[tutor.id]" tipo="erro" titulo="Não foi possível carregar os animais">
            {{ erroAnimais[tutor.id] }}
          </Aviso>
          <ul v-else-if="(animais[tutor.id] ?? []).length > 0" class="flex flex-col gap-1.5">
            <li v-for="animal in animais[tutor.id]" :key="animal.id">
              <NuxtLink
                :to="`/animais/${animal.id}`"
                class="flex min-h-[44px] items-center justify-between gap-2 rounded-plaqueta border-2 border-transparent px-3 py-2 font-texto text-sm hover:border-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
              >
                <span class="font-medium">{{ animal.nome }}</span>
                <span class="text-tinta/60">
                  {{ [animal.especie, animal.raca].filter(Boolean).join(' · ') || '—' }}
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p v-else class="font-texto text-sm text-tinta/60">
            Este tutor ainda não tem animais cadastrados.
          </p>
        </div>
      </li>
    </ul>

    <div v-if="totalPaginas > 1" class="flex items-center justify-center gap-3">
      <Botao
        variante="fantasma"
        :desabilitado="pagina <= 1"
        @click="pagina = Math.max(1, pagina - 1)"
      >
        Anterior
      </Botao>
      <span class="font-texto text-sm text-tinta/70">
        Página {{ pagina }} de {{ totalPaginas }}
      </span>
      <Botao
        variante="fantasma"
        :desabilitado="pagina >= totalPaginas"
        @click="pagina = Math.min(totalPaginas, pagina + 1)"
      >
        Próxima
      </Botao>
    </div>

    <!-- Modal: novo tutor -->
    <Modal
      :aberto="tutorAberto"
      titulo="Novo tutor"
      descricao="O consentimento já vem desmarcado; marque apenas se o cliente autorizar o aviso."
      @fechar="tutorAberto = false"
    >
      <Aviso v-if="erroTutorGeral" tipo="erro" class="mb-3">{{ erroTutorGeral }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="salvarTutor">
        <Campo
          v-model="formTutor.nome"
          rotulo="Nome"
          autocomplete="name"
          obrigatorio
          :erro="errosTutor.nome"
        />
        <Campo
          v-model="formTutor.telefone"
          rotulo="Telefone"
          tipo="tel"
          inputmode="tel"
          autocomplete="tel"
          placeholder="(11) 99999-0000"
          obrigatorio
          :erro="errosTutor.telefone"
        />
        <Campo
          v-model="formTutor.email"
          rotulo="E-mail (opcional)"
          tipo="email"
          autocomplete="email"
          :erro="errosTutor.email"
        />
        <label class="flex min-h-[44px] items-start gap-2 font-texto text-sm text-tinta">
          <input
            v-model="formTutor.consentimento"
            type="checkbox"
            class="mt-1 h-5 w-5 shrink-0 rounded border-tinta/30 text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          />
          <span>O cliente autoriza receber o aviso de recompra (LGPD).</span>
        </label>
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvandoTutor" @click="tutorAberto = false">
          Cancelar
        </Botao>
        <Botao :carregando="salvandoTutor" @click="salvarTutor">Salvar tutor</Botao>
      </template>
    </Modal>

    <!-- Modal: novo animal -->
    <Modal
      :aberto="animalAberto"
      titulo="Novo animal"
      :descricao="`Para ${formAnimal.tutorNome}`"
      @fechar="animalAberto = false"
    >
      <Aviso v-if="erroAnimalGeral" tipo="erro" class="mb-3">{{ erroAnimalGeral }}</Aviso>
      <form class="flex flex-col gap-4" @submit.prevent="salvarAnimal">
        <Campo v-model="formAnimal.nome" rotulo="Nome" obrigatorio :erro="errosAnimal.nome" />
        <div class="grid gap-4 sm:grid-cols-2">
          <Campo v-model="formAnimal.especie" rotulo="Espécie" :erro="errosAnimal.especie" />
          <Campo v-model="formAnimal.raca" rotulo="Raça" :erro="errosAnimal.raca" />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label for="animal-porte" class="font-texto text-sm font-medium text-tinta">Porte</label>
            <select
              id="animal-porte"
              v-model="formAnimal.porte"
              class="min-h-[44px] rounded-plaqueta border-2 border-tinta bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            >
              <option value="">—</option>
              <option v-for="porte in Object.values(PORTES)" :key="porte" :value="porte">
                {{ porte }}
              </option>
            </select>
          </div>
          <div class="flex flex-col gap-1.5">
            <label for="animal-sexo" class="font-texto text-sm font-medium text-tinta">Sexo</label>
            <select
              id="animal-sexo"
              v-model="formAnimal.sexo"
              class="min-h-[44px] rounded-plaqueta border-2 border-tinta bg-giz px-3 py-2 font-texto text-tinta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            >
              <option value="">—</option>
              <option v-for="sexo in Object.values(SEXOS_ANIMAL)" :key="sexo" :value="sexo">
                {{ sexo }}
              </option>
            </select>
          </div>
        </div>
        <Campo
          v-model="formAnimal.nascimento"
          rotulo="Nascimento (opcional)"
          tipo="date"
          :erro="errosAnimal.nascimento"
        />
      </form>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="salvandoAnimal" @click="animalAberto = false">
          Cancelar
        </Botao>
        <Botao :carregando="salvandoAnimal" @click="salvarAnimal">Salvar animal</Botao>
      </template>
    </Modal>
  </div>
</template>
