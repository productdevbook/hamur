<script setup lang="ts">
import { computed } from "vue"

const props = defineProps<{ points: number[] }>()
const line = computed(() => props.points.map((point, at) => `${at * 10},${40 - point}`).join(" "))
</script>

<template>
  <svg viewBox="0 0 100 40" role="img" aria-label="Sales">
    <polyline fill="none" stroke="currentColor" :points="line" />
  </svg>
</template>
