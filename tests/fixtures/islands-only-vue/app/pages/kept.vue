<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Dynamic from "#app/islands/svelte/Dynamic"
import Elsewhere from "#app/islands/svelte/Elsewhere"
import Spread from "#app/islands/svelte/Spread"

const mode = "only"
const extra = { props: { start: 2 } }
const listed = [Elsewhere]
</script>

<template>
  <main>
    <h1>Kept</h1>
    <Island :component="Elsewhere" :props="{ start: listed.length }" on="only" />
    <Island :component="Spread" on="only" v-bind="extra" />
    <Island :component="Dynamic" :props="{ start: 3 }" :on="mode" />
  </main>
</template>
