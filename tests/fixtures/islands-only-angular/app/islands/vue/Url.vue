<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="url-vue" data-marker="marker-url-vue" @click="count++">
    {{ `Url vue ${props.start + count}` }}
  </button>
</template>
