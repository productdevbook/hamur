<script setup lang="ts">
defineProps<{ collapsed?: boolean }>()
</script>

<template>
  <div>
    <header>Guest layout</header>
    <p>Collapsed {{ String(collapsed) }}</p>
    <slot />
  </div>
</template>
