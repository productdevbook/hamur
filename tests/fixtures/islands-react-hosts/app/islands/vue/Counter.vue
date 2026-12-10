<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number; label: string }>()
const count = ref(0)
</script>

<template>
  <div>
    <button type="button" id="vue-counter" @click="count++">{{ `${props.label} ${props.start + count}` }}</button>
    <a id="vue-link" href="/second">Second</a>
  </div>
</template>
