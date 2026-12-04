<script setup lang="ts">
import { inject, provide } from "vue"
import { noteOutlet } from "hamur/adapter"
import { EntryKey, OutletKey, OutletValueKey, SlotsKey } from "../context.ts"

const props = defineProps<{ context?: unknown; name?: string }>()
const outlet = inject(OutletKey, null)
const slots = inject(SlotsKey, null)
const owner = inject(EntryKey, null)
const above = inject(OutletValueKey, null)
provide(OutletValueKey, () => (props.context !== undefined ? props.context : above?.()))
const isDev = (import.meta as { dev?: boolean }).dev === true
const warned = new Set<string>()
if (isDev && props.name === undefined) noteOutlet(owner?.())
const Child = () => {
  if (props.name === undefined) return outlet?.value?.() ?? null
  const all = slots?.()
  if (isDev && !(all && props.name in all) && !warned.has(props.name)) {
    warned.add(props.name)
    console.warn(`Outlet name "${props.name}" has no slot in ${owner?.()}`)
  }
  return all?.[props.name]?.() ?? null
}
</script>

<template>
  <Child />
</template>
