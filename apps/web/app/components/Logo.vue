<script setup lang="ts">
defineProps<{ claro?: boolean }>()
</script>

<template>
  <span class="inline-flex items-center gap-2.5 font-titulo text-xl font-bold tracking-tight" :class="claro ? 'text-nevoa' : 'text-verde'">
    <img src="/logo.svg" alt="" width="36" height="36" class="h-9 w-9 shrink-0 rounded-[10px]" :class="{ 'ring-1 ring-lima/40': claro }" />
    PetLembra
  </span>
</template>
