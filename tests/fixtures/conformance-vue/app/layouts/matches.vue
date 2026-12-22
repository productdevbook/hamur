<script setup lang="ts">
import { computed } from "vue"
import { useMatches } from "@hamur/adapter-vue"

const matches = useMatches()
const parent = computed(() => matches.value.find((match) => match.name === "matches")?.data?.matches)
const child = computed(() => matches.value.find((match) => match.name === "matches-child")?.data?.matchesChild)
const titles = computed(() => [parent.value, child.value].flatMap((data) => data?.title ?? []).join("|"))
</script>

<template>
  <div>
    <header>Matches layout</header>
    <p>Titles: {{ titles }}</p>
    <p>Parent loads: {{ parent?.loads ?? "none" }}</p>
    <p>Child data: {{ JSON.stringify(child ?? null) }}</p>
    <slot />
  </div>
</template>
