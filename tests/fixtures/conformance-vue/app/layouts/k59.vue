<script setup lang="ts">
import type { ComputedRef } from "vue"
import { useData, useRouteData } from "@hamur/adapter-vue"

const layout = useData<{ user: string; runs: number; at: number }>()
const a = useRouteData("k59" as never) as ComputedRef<{ runs: number } | undefined>
const b = useRouteData("k59-child" as never) as ComputedRef<{ runs: number } | undefined>
</script>

<template>
  <div>
    <header>K59 layout</header>
    <p>K59 user: {{ layout?.user ?? "none" }}</p>
    <p>K59 layout runs: {{ layout?.runs ?? "none" }}</p>
    <p>K59 layout at: {{ layout?.at ?? "none" }}</p>
    <p>K59 a runs: {{ a?.runs ?? "none" }}</p>
    <p>K59 b runs: {{ b?.runs ?? "none" }}</p>
    <slot />
  </div>
</template>
