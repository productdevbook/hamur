<script setup lang="ts">
import { ref, watch } from "vue"

const props = defineProps<{ start?: number }>()
const count = ref(props.start ?? 0)
watch(
  () => props.start,
  (start) => {
    count.value = start ?? 0
  },
)
</script>

<template>
  <button type="button" @click="count++">{{ count }}</button>
</template>
