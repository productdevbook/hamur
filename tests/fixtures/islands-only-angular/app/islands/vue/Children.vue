<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(0)
</script>

<template>
  <button type="button" id="children-vue" data-marker="marker-children-vue" @click="count++">
    {{ `Children vue ${props.start + count}` }}
  </button>
</template>
