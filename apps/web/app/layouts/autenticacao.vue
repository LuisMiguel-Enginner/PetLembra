<template>
  <div class="flex min-h-dvh flex-col bg-indigo">
    <div class="flex flex-1 items-center justify-center p-4 sm:p-6">
      <main class="w-full max-w-md rounded-plaqueta border-2 border-tinta bg-giz p-6 text-tinta sm:p-8">
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-2 rounded-plaqueta font-titulo text-2xl font-bold tracking-tight text-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 focus-visible:ring-offset-giz"
        >
          <span
            class="grid h-9 w-9 shrink-0 place-items-center rounded-pilula border-2 border-tinta bg-gema font-titulo text-base font-bold text-tinta"
            aria-hidden="true"
          >
            P
          </span>
          PetLembra
        </NuxtLink>
        <div class="mt-6">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>
