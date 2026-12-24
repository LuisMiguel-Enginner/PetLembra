<template>
  <div class="flex min-h-dvh flex-col bg-verde">
    <div class="flex flex-1 items-center justify-center p-4 sm:p-6">
      <section class="w-full max-w-md rounded-plaqueta bg-nevoa p-6 text-tinta shadow-plq sm:p-8">
        <NuxtLink to="/" class="font-titulo text-2xl font-bold tracking-tight text-verde">
          PetLembra
        </NuxtLink>
        <div class="mt-6">
          <slot />
        </div>
      </section>
    </div>
  </div>
</template>
