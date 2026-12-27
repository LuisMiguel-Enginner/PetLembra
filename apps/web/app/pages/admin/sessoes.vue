<script setup lang="ts">
import { computed, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import Modal from '~/components/ui/Modal.vue'
import { useApi } from '~/composables/useApi'
import { ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'admin' })

const api = useApi()
const { data, pending, error, refresh } = await useAsyncData('sessoes-admin', () =>
  api.listarSessoesAdmin()
)
const sessoes = computed(() => data.value?.sessoes ?? [])
const alvo = ref('')
const senha = ref('')
const codigoMfa = ref('')
const erroAcao = ref('')
const processando = ref(false)
const modal = ref(false)

function abrir(id: string) {
  alvo.value = id
  senha.value = ''
  codigoMfa.value = ''
  erroAcao.value = ''
  modal.value = true
}

async function revogar() {
  processando.value = true
  erroAcao.value = ''
  try {
    await api.revogarSessaoAdmin(alvo.value, senha.value, codigoMfa.value || undefined)
    modal.value = false
    await refresh()
  } catch (falha) {
    erroAcao.value = falha instanceof ErroApi ? falha.message : 'Não foi possível revogar a sessão.'
  } finally {
    processando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <header>
      <h1 class="font-titulo text-3xl font-bold">Sessões do administrador</h1>
      <p class="mt-1 text-sm text-tinta/70">Revogue sessões que você não reconhece. A sessão atual é identificada.</p>
      <NuxtLink to="/admin/seguranca" class="mt-2 inline-flex min-h-[44px] items-center text-sm font-medium text-verde">Voltar à segurança</NuxtLink>
    </header>

    <Aviso v-if="error" tipo="erro">{{ error.message }}</Aviso>
    <p v-if="pending" class="text-sm">Carregando sessões…</p>
    <ul v-else class="flex flex-col gap-3">
      <li v-for="sessao in sessoes" :key="String(sessao.id)" class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
        <p class="font-semibold">{{ sessao.id === data?.atual ? 'Sessão atual' : 'Outra sessão' }}</p>
        <p class="mt-1 text-sm">Criada: {{ sessao.criadoEm }}</p>
        <p class="text-sm">Expira: {{ sessao.expiraEm }}</p>
        <p class="text-sm">IP: {{ sessao.ip || 'não informado' }} · {{ sessao.userAgent || 'dispositivo não identificado' }}</p>
        <Botao
          v-if="!sessao.revogadoEm"
          class="mt-3"
          variante="perigo"
          @click="abrir(String(sessao.id))"
        >
          Revogar sessão
        </Botao>
        <p v-else class="mt-2 text-sm text-tinta/60">Revogada em {{ sessao.revogadoEm }}</p>
      </li>
    </ul>

    <Modal :aberto="modal" titulo="Revogar sessão" descricao="Confirme sua senha e o código MFA para continuar." @fechar="modal = false">
      <Aviso v-if="erroAcao" tipo="erro" class="mb-3">{{ erroAcao }}</Aviso>
      <div class="flex flex-col gap-3">
        <Campo v-model="senha" tipo="password" rotulo="Sua senha" autocomplete="current-password" />
        <Campo v-model="codigoMfa" rotulo="Código MFA" autocomplete="one-time-code" inputmode="numeric" />
      </div>
      <template #acoes>
        <Botao variante="fantasma" :desabilitado="processando" @click="modal = false">Cancelar</Botao>
        <Botao variante="perigo" :carregando="processando" @click="revogar">Revogar</Botao>
      </template>
    </Modal>
  </div>
</template>
