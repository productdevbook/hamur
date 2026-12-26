<script setup lang="ts" generic="T">
import AwaitValue from "./AwaitValue.ts"

const props = defineProps<{ resolve: T }>()
defineSlots<{
  default(props: { value: Awaited<T> }): unknown
  fallback?(): unknown
  error?(props: { error: Error }): unknown
}>()

let previous: unknown
let key = 0
const keyOf = (value: unknown) => {
  if (!Object.is(previous, value)) {
    previous = value
    key++
  }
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
