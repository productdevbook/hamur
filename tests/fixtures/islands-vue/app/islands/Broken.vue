<script setup lang="ts">
const props = defineProps<{ label: string }>()
throw new Error(`island ${props.label}`)
</script>

<template>
  <p>never</p>
</template>
