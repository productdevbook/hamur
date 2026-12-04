<script setup lang="ts">
defineProps<{ color: string }>()
</script>

<template>
  <span class="badge" :data-color="color"><slot /></span>
</template>
