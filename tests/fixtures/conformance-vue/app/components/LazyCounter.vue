<script lang="ts">
Object.assign(globalThis, { __lazyCounterLoaded: true })
</script>

<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(props.start)
</script>

<template>
  <button type="button" @click="count++">lazy-count: {{ count }}</button>
</template>
