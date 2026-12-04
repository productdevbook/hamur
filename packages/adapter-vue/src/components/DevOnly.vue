<script setup lang="ts">
const isDev = (import.meta as { dev?: boolean }).dev === true
</script>

<template>
  <slot v-if="isDev" />
  <slot v-else name="fallback" />
</template>
