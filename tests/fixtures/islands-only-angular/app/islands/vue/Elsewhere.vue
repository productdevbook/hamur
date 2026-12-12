<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="elsewhere-vue" data-marker="marker-elsewhere-vue" @click="count++">
    {{ `Elsewhere vue ${props.start + count}` }}
  </button>
</template>
