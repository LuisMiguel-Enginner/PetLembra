<script setup lang="ts">
import Logo from '~/components/Logo.vue'
</script>

<template>
  <div class="grid min-h-dvh bg-white text-tinta lg:grid-cols-[1.1fr_1fr]">
    <aside class="relative hidden flex-col justify-between overflow-hidden bg-verde p-12 text-nevoa lg:flex">
      <Logo claro />

      <!-- Peça central: coleira de couro com a medalha de identificação. -->
      <svg class="mx-auto w-full max-w-md overflow-visible" viewBox="0 0 400 360" aria-hidden="true">
        <g fill="none" stroke="#cfa760" stroke-opacity="0.14">
          <circle cx="200" cy="220" r="110" /><circle cx="200" cy="220" r="150" /><circle cx="200" cy="220" r="195" />
        </g>
        <path d="M-400 -138C-100 90 60 100 200 100S500 90 800 -138" fill="none" stroke="#6b4429" stroke-width="42" />
        <path d="M-400 -151C-100 77 60 87 200 87S500 77 800 -151M-400 -125C-100 103 60 113 200 113S500 103 800 -125" fill="none" stroke="#d9b98c" stroke-width="1.5" stroke-dasharray="7 6" />
        <circle cx="200" cy="122" r="17" fill="none" stroke="#cfa760" stroke-width="7" />
        <circle cx="200" cy="222" r="88" fill="#cfa760" />
        <circle cx="200" cy="222" r="74" fill="none" stroke="#14322b" stroke-opacity="0.35" stroke-width="2" />
        <g fill="#14322b">
          <ellipse cx="200" cy="244" rx="28" ry="23" /><circle cx="163" cy="222" r="12" /><circle cx="184" cy="198" r="13" />
          <circle cx="216" cy="198" r="13" /><circle cx="237" cy="222" r="12" />
        </g>
      </svg>

      <div class="max-w-md">
        <p class="font-titulo text-3xl font-semibold leading-tight">Todo cliente tem a hora certa de voltar.</p>
        <p class="mt-3 text-nevoa/70">Ração, vacina e vermífugo acompanhados para a sua loja chamar no momento certo.</p>
      </div>
    </aside>

    <main class="flex items-center justify-center px-6 py-10">
      <div class="w-full max-w-sm">
        <NuxtLink to="/bem-vindo" class="mb-8 inline-flex rounded-md lg:hidden"><Logo /></NuxtLink>
        <slot />
      </div>
    </main>
  </div>
</template>
