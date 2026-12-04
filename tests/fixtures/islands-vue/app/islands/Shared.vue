<script setup lang="ts">
import { ref } from "vue"
import { useState } from "@hamur/adapter-vue"

defineProps<{ name: string }>()
const count = useState("count", 0)
const shown = ref(true)
</script>

<template>
  <div :id="`shared-${name}`">
    <button type="button" :id="`count-${name}`" @click="count++">{{ `count ${count}` }}</button>
    <slot v-if="shown" />
    <button type="button" :id="`toggle-${name}`" @click="shown = !shown">toggle</button>
  </div>
</template>
