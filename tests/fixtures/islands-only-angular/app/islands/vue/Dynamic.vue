<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="dynamic-vue" data-marker="marker-dynamic-vue" @click="count++">
    {{ `Dynamic vue ${props.start + count}` }}
  </button>
</template>
