<script setup lang="ts">
import { ref } from "vue"

const props = defineProps<{ start: number }>()
const count = ref(props.start)
</script>

<template>
  <button type="button" id="k70-counter" @click="count++">{{ `K70 counter ${count}` }}</button>
</template>
