<script setup lang="ts">
defineProps<{ language?: string; filename?: string; highlights?: number[] }>()
</script>

<template>
  <pre :data-language="language" :data-filename="filename" :data-highlights="highlights?.join(',')"><slot /></pre>
</template>
