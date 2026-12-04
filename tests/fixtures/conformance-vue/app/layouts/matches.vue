<script setup lang="ts">
import type { ComputedRef } from "vue"
import { useData, useMatches, useRouteData } from "@hamur/adapter-vue"

const matches = useMatches()
const parent = useRouteData("matches" as never) as ComputedRef<{ loads: number } | undefined>
const child = useRouteData("matches-child" as never) as ComputedRef<unknown>
const data = useData()
</script>

<template>
  <div>
    <header>Matches layout</header>
    <p>Titles: {{ matches.map((match) => match.data?.title).join("|") }}</p>
    <p>Parent loads: {{ parent?.loads ?? "none" }}</p>
    <p>Child data: {{ JSON.stringify(child ?? null) }}</p>
    <p>Layout data: {{ JSON.stringify(data) }}</p>
    <slot />
  </div>
</template>
