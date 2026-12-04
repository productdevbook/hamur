<script setup lang="ts">
import { onErrorCaptured, onMounted, ref, useId } from "vue"
import { clientFallbackIds } from "../client-fallback.ts"

defineProps<{ keepFallback?: boolean; onSsrError?: (error: unknown) => unknown }>()

const id = useId()
const rendered = clientFallbackIds.has(id)
const fresh = ref(!rendered)
const caught: { error?: unknown; failed: boolean } = { failed: false }
// Vue hands a child's setup or render throw to the parents' hooks, not to the caller of the server renderer; the browser leaves it to the app.
onErrorCaptured((error) => {
  if (typeof window !== "undefined") return
  if (!caught.failed) Object.assign(caught, { error, failed: true })
  return false
})
onMounted(() => {
  if (!rendered) return
  clientFallbackIds.delete(id)
  fresh.value = true
})
</script>

<template>
  <slot v-if="!fresh" name="fallback" />
  <Suspense v-else-if="rendered && keepFallback">
    <slot />
    <template #fallback><slot name="fallback" /></template>
  </Suspense>
  <slot v-else />
</template>
