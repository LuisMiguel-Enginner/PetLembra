<script setup lang="ts">
import { watch, ref, computed } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useApi } from '~/composables/useApi'
import { ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'admin' })

const api = useApi()
const { data: lista } = await useAsyncData('suporte-lojas', () => api.listarLojasPlataforma())
const lojas = computed(() => lista.value?.lojas ?? [])
const lojaId = ref('')
const usuarios = ref<{ id: string; nome: string; email: string; perfil: string; ativo: number }[]>([])
const usuarioId = ref('')
const senha = ref('')
const codigoMfa = ref('')
const linkReset = ref('')
const observacao = ref('')
const mensagem = ref('')
const erro = ref('')
const carregando = ref(false)

watch(lojaId, async (id) => {
  usuarioId.value = ''
  linkReset.value = ''
  observacao.value = ''
  if (!id) {
    usuarios.value = []
    return
  }
  carregando.value = true
  erro.value = ''
  try {
    const [respostaUsuarios, nota] = await Promise.all([
      api.listarUsuariosLojaPlataforma(id),
      api.obterNotaLoja(id)
    ])
    usuarios.value = respostaUsuarios.usuarios
    observacao.value = nota.observacao
  } catch (falha) {
    erro.value = falha instanceof ErroApi ? falha.message : 'Não foi possível carregar os dados da loja.'
  } finally {
    carregando.value = false
  }
})

async function gerarLink() {
  if (!usuarioId.value) return
  carregando.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    const resposta = await api.gerarResetSenhaPlataforma(
      usuarioId.value,
      senha.value,
      codigoMfa.value || undefined
    )
    linkReset.value = resposta.link
    mensagem.value = `Link válido até ${resposta.expiraEm}. Copie e compartilhe por canal seguro.`
  } catch (falha) {
    erro.value = falha instanceof ErroApi ? falha.message : 'Não foi possível gerar o link.'
  } finally {
    carregando.value = false
  }
}

async function salvarNota() {
  if (!lojaId.value) return
  carregando.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    await api.salvarNotaLoja(lojaId.value, observacao.value)
    mensagem.value = 'Nota interna salva.'
  } catch (falha) {
    erro.value = falha instanceof ErroApi ? falha.message : 'Não foi possível salvar a nota.'
  } finally {
    carregando.value = false
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-5">
    <header>
      <h1 class="font-titulo text-3xl font-bold">Suporte às lojas</h1>
      <p class="mt-1 text-sm text-tinta/70">Gere um link de redefinição de uso único e registre contexto interno.</p>
    </header>
    <Aviso v-if="erro" tipo="erro">{{ erro }}</Aviso>
    <Aviso v-if="mensagem" tipo="sucesso">{{ mensagem }}</Aviso>
    <label class="flex flex-col gap-1 text-sm font-medium">
      Loja
      <select v-model="lojaId" class="min-h-[48px] rounded-lg border border-tinta/20 bg-white px-3">
        <option value="">Selecione uma loja</option>
        <option v-for="loja in lojas" :key="loja.id" :value="loja.id">{{ loja.nome }}</option>
      </select>
    </label>

    <section v-if="lojaId" class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
      <h2 class="font-titulo text-xl font-semibold">Redefinir senha de usuário</h2>
      <p class="mt-1 text-sm">O link é mostrado uma única vez aqui. Compartilhe somente com o usuário correto.</p>
      <div class="mt-4 flex flex-col gap-3">
        <label class="flex flex-col gap-1 text-sm font-medium">
          Usuário
          <select v-model="usuarioId" class="min-h-[48px] rounded-lg border border-tinta/20 bg-white px-3">
            <option value="">Selecione um usuário</option>
            <option v-for="usuario in usuarios" :key="usuario.id" :value="usuario.id">
              {{ usuario.nome }} · {{ usuario.email }} · {{ usuario.ativo ? 'ativo' : 'inativo' }}
            </option>
          </select>
        </label>
        <Campo v-model="senha" tipo="password" rotulo="Sua senha de administrador" autocomplete="current-password" />
        <Campo v-model="codigoMfa" rotulo="Código MFA" autocomplete="one-time-code" inputmode="numeric" />
        <Botao :carregando="carregando" :desabilitado="!usuarioId || !senha" @click="gerarLink">Gerar link de redefinição</Botao>
        <output v-if="linkReset" class="break-all rounded-lg border border-tinta/20 bg-white p-3 text-sm">{{ linkReset }}</output>
      </div>
    </section>

    <section v-if="lojaId" class="rounded-plaqueta border-2 border-tinta bg-giz p-4">
      <h2 class="font-titulo text-xl font-semibold">Nota interna</h2>
      <label class="mt-3 flex flex-col gap-1 text-sm font-medium">
        Visível somente à administração da plataforma
        <textarea v-model="observacao" rows="5" maxlength="5000" class="rounded-lg border border-tinta/20 bg-white p-3" />
      </label>
      <Botao class="mt-3" :carregando="carregando" @click="salvarNota">Salvar nota</Botao>
    </section>
  </div>
</template>
