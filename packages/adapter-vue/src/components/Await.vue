<script setup lang="ts" generic="T">
import AwaitValue from "./AwaitValue.ts"

const props = defineProps<{ resolve: T }>()
defineSlots<{
  default(props: { value: Awaited<T> }): unknown
  fallback?(): unknown
  error?(props: { error: Error }): unknown
}>()

const keys = new WeakMap<object, number>()
let count = 0
const keyOf = (value: unknown): string | number => {
  if (typeof value !== "object" && typeof value !== "function") return String(value)
  if (value === null) return "null"
  let key = keys.get(value)
  if (key === undefined) keys.set(value, (key = count++))
  return key
}
</script>

<template>
  <Suspense :timeout="0">
    <AwaitValue :key="keyOf(props.resolve)" :resolve="props.resolve">
      <template #default="{ value }"><slot :value="value" /></template>
      <template v-if="$slots.error" #error="{ error }"><slot name="error" :error="error" /></template>
    </AwaitValue>
    <template #fallback><slot name="fallback" /></template>
  </Suspense>
</template>
