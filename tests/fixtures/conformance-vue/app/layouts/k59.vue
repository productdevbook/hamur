<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { loadK59Layout } from "#server"

export const reads = { k59Layout: read(loadK59Layout) }
</script>

<script setup lang="ts">
import { computed } from "vue"
import { useData, useMatches } from "@hamur/adapter-vue"

const data = useData(reads)
const layout = computed(() => data.value.k59Layout)
const matches = useMatches()
const a = computed(() => matches.value.find((match) => match.name === "k59")?.data?.k59)
const b = computed(() => matches.value.find((match) => match.name === "k59-child")?.data?.k59Child)
</script>

<template>
  <div>
    <header>K59 layout</header>
    <p>K59 user: {{ layout.user }}</p>
    <p>K59 layout runs: {{ layout.runs }}</p>
    <p>K59 layout at: {{ layout.at }}</p>
    <p>K59 a runs: {{ a?.runs ?? "none" }}</p>
    <p>K59 b runs: {{ b?.runs ?? "none" }}</p>
    <slot />
  </div>
</template>
