<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import Campo from '~/components/ui/Campo.vue'
import { useSessao } from '~/composables/useSessao'
import { camposDoErro, ErroApi } from '~/lib/api/client'

definePageMeta({ layout: 'autenticacao', publica: true })

const { aceitarConvite } = useSessao()
const rota = useRoute()

const token = computed(() => (typeof rota.query.token === 'string' ? rota.query.token : ''))

const formulario = reactive({ nome: '', senha: '', confirmacao: '' })
const erros = reactive<Record<string, string>>({})
const erroGeral = ref('')
const enviando = ref(false)

function limparErros() {
  for (const chave of Object.keys(erros)) delete erros[chave]
}

async function enviar() {
  erroGeral.value = ''
  limparErros()

  if (formulario.senha !== formulario.confirmacao) {
    erros.confirmacao = 'As senhas não são iguais.'
    return
  }

  enviando.value = true
  try {
    await aceitarConvite({
      token: token.value,
      nome: formulario.nome.trim(),
      senha: formulario.senha
    })
    await navigateTo('/')
  } catch (erro) {
    const campos = camposDoErro(erro)
    Object.assign(erros, campos)
    if (Object.keys(campos).length === 0) {
      erroGeral.value =
        erro instanceof ErroApi ? erro.message : 'Não foi possível aceitar o convite.'
    }
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="font-titulo text-2xl font-bold tracking-tight text-tinta">Aceitar convite</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">
        Você foi convidado para a equipe. Defina seu nome e sua senha.
      </p>
    </div>

    <Aviso v-if="!token" tipo="erro" titulo="Convite inválido">
      O link do convite está incompleto. Peça um novo convite à loja.
    </Aviso>

    <template v-else>
      <Aviso v-if="erroGeral" tipo="erro" titulo="Não foi possível aceitar o convite">
        {{ erroGeral }}
      </Aviso>

      <form class="flex flex-col gap-4" novalidate @submit.prevent="enviar">
        <Campo
          v-model="formulario.nome"
          rotulo="Seu nome"
          autocomplete="name"
          obrigatorio
          :desabilitado="enviando"
          :erro="erros.nome"
        />

        <Campo
          v-model="formulario.senha"
          rotulo="Senha"
          tipo="password"
          autocomplete="new-password"
          ajuda="Use ao menos 8 caracteres."
          obrigatorio
          :desabilitado="enviando"
          :erro="erros.senha"
        />

        <Campo
          v-model="formulario.confirmacao"
          rotulo="Confirme a senha"
          tipo="password"
          autocomplete="new-password"
          obrigatorio
          :desabilitado="enviando"
          :erro="erros.confirmacao"
        />

        <Botao tipo="submit" largura-total :carregando="enviando">Entrar na equipe</Botao>
      </form>
    </template>
  </div>
</template>
