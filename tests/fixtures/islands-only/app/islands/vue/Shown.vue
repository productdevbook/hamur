<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="shown-vue" data-marker="marker-shown-vue" @click="count++">
    {{ `Shown vue ${props.start + count}` }}
  </button>
</template>
