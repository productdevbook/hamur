<script setup lang="ts">
import { ref } from "vue"
import "./tally.css"

defineProps<{ label: string }>()
const count = ref(0)
</script>

<template>
  <button class="tally" @click="count++">{{ label }} {{ count }}</button>
</template>
