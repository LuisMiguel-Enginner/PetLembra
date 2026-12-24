<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SessaoResposta } from '@petlembra/shared'
import Aviso from '~/components/ui/Aviso.vue'
import Botao from '~/components/ui/Botao.vue'
import { useSessao } from '~/composables/useSessao'
import { MOCK_LOJA, MOCK_USUARIO } from '~/lib/api/mocks'

definePageMeta({ layout: 'autenticacao', publica: true })

const { entrar } = useSessao()
const rota = useRoute()
const entrando = ref(false)

const destino = computed(() =>
  typeof rota.query.redirecionar === 'string' ? rota.query.redirecionar : '/'
)

async function entrarDemonstracao() {
  entrando.value = true
  const sessao: SessaoResposta = { usuario: MOCK_USUARIO, loja: MOCK_LOJA }
  entrar(sessao)
  await navigateTo(destino.value)
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div>
      <h1 class="font-titulo text-2xl font-bold tracking-tight">Entrar</h1>
      <p class="mt-1 font-texto text-sm text-tinta/70">Acesse o painel da sua loja.</p>
    </div>

    <Aviso tipo="atencao" titulo="Acesso de demonstração">
      O login de verdade, com e-mail e senha, chega na Onda 2. Por enquanto, use o botão abaixo para
      abrir a demonstração.
    </Aviso>

    <Botao largura-total :carregando="entrando" @click="entrarDemonstracao">
      Entrar na demonstração
    </Botao>
  </div>
</template>
