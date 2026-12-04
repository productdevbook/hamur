<script setup lang="ts">
import { onMounted, provide, ref, useSlots } from "vue"
import { ClientOnlyKey } from "../client-component.ts"

const hydrated = ref(false)
const slots = useSlots()
provide(ClientOnlyKey, { fallback: slots.fallback })
onMounted(() => {
  hydrated.value = true
})
</script>

<template>
  <slot v-if="hydrated" />
  <slot v-else name="fallback" />
</template>
