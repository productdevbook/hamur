<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number; label: string }>()
const count = ref(props.start)
</script>

<template>
  <button type="button" id="counter" @click="count++">{{ `${label} ${count}` }}</button>
</template>
