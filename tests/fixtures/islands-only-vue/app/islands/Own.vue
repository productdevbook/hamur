<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="own-vue" data-marker="marker-own-vue" @click="count++">
    {{ `Own vue ${props.start + count}` }}
  </button>
</template>
