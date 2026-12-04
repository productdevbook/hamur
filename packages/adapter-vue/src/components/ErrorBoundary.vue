<script setup lang="ts">
import { inject, onErrorCaptured, ref, shallowRef, useId } from "vue"
import { StateKey } from "../context.ts"
import type { ErrorBoundaryFallbackProps } from "hamur/adapter"

const props = defineProps<{ fallback?: (props: ErrorBoundaryFallbackProps) => unknown }>()

const state = inject(StateKey, null)
const key = `$boundary:${useId()}`
const seeded = state?.get<{ name: string; message: string }>(key)
if (seeded) state?.set(key, undefined)

const failed = ref(seeded !== undefined)
const error = shallowRef<unknown>(seeded && Object.assign(new Error(seeded.message), { name: seeded.name }))
const reset = () => {
  failed.value = false
  error.value = undefined
}
const Fallback = () => props.fallback?.({ error: error.value, reset }) as never

onErrorCaptured((caught) => {
  error.value = caught
  failed.value = true
  return false
})
</script>

<template>
  <slot v-if="!failed" />
  <Fallback v-else-if="fallback" />
  <slot v-else name="fallback" :error="error" :reset="reset" />
</template>
