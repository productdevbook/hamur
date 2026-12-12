<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="spread-vue" data-marker="marker-spread-vue" @click="count++">
    {{ `Spread vue ${props.start + count}` }}
  </button>
</template>
