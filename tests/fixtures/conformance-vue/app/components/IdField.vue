<script setup lang="ts">
import { useId } from "@hamur/adapter-vue"

defineProps<{ label: string }>()
const id = useId()
</script>

<template>
  <div>
    <label :for="id">{{ label }}</label>
    <input :id="id" />
  </div>
</template>
