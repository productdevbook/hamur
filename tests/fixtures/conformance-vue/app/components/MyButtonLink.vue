<script setup lang="ts">
import { useLink } from "@hamur/adapter-vue"

const props = defineProps<{ to: string; label: string }>()
const link = useLink(() => props.to)
</script>

<template>
  <div>
    <p>
      <a v-bind="link.attrs">{{ label }}</a>
    </p>
    <p>
      <button @click="link.navigate">{{ label }} button</button>
    </p>
  </div>
</template>
