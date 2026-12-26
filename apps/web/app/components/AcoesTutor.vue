<script setup lang="ts">
import { ref } from 'vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useApi } from '~/composables/useApi'
import type { Tutor } from '@petlembra/shared'

const props = defineProps<{ tutor: Tutor }>()
const emit = defineEmits<{ mudou: [] }>()
const api = useApi()
const editando = ref(false)
const confirmando = ref(false)
const nome = ref('')
const telefone = ref('')
const erro = ref('')

async function executar(acao: () => Promise<unknown>) {
  erro.value = ''
  try {
    await acao()
    editando.value = confirmando.value = false
    emit('mudou')
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível concluir.'
  }
}

function editar() {
  nome.value = props.tutor.nome
  telefone.value = props.tutor.telefone
  editando.value = !editando.value
}

async function baixar() {
  const dados = await api.exportarDadosLgpd({ tutorId: props.tutor.id })
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: 'dados-do-tutor.json' }).click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap gap-2">
      <Botao variante="fantasma" @click="editar">Editar</Botao>
      <Botao variante="fantasma" @click="executar(baixar)">Baixar dados</Botao>
      <Botao v-if="tutor.consentimento" variante="fantasma" @click="executar(() => api.pararContatoLgpd({ tutorId: tutor.id }))">
        Parar avisos
      </Botao>
      <Botao v-if="!confirmando" variante="fantasma" @click="confirmando = true">Excluir dados</Botao>
      <Botao v-else variante="perigo" @click="executar(() => api.excluirDadosLgpd({ tutorId: tutor.id, confirmar: true }))">
        Confirmar exclusão (sem volta)
      </Botao>
    </div>
    <div v-if="editando" class="flex flex-col gap-2">
      <Campo v-model="nome" rotulo="Nome do tutor" />
      <Campo v-model="telefone" rotulo="Telefone do tutor" />
      <Botao @click="executar(() => api.atualizarTutor(tutor.id, { nome, telefone }))">Salvar alterações</Botao>
    </div>
    <p v-if="erro" role="alert" class="text-sm text-telha">{{ erro }}</p>
  </div>
</template>
