<script setup lang="ts">
defineProps<{ language?: string; filename?: string; highlights?: number[]; code?: string }>()
</script>

<template>
  <pre
    :data-language="language"
    :data-filename="filename"
    :data-highlights="highlights?.join(',')"
    :data-code="code"
  ><slot /></pre>
</template>
