<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number; label: string }>()
const count = ref(props.start)
</script>

<template>
  <button type="button" id="vue-fragment" @click="count++">{{ `${props.label} ${count}` }}</button>
  <span id="vue-fragment-tail">tail</span>
</template>
