<script lang="ts">
import type { PageMeta } from "hamur/app"
import { read } from "@hamur/adapter-vue"
import { loadDeferredSlow } from "#server"

export const reads = { slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import { ref } from "vue"

const loaded = useData(reads)
const first = ref(0)
const late = ref(0)
</script>

<template>
  <main>
    <h1>Early taps late</h1>
    <button id="first" type="button" @click="first++">First</button>
    <Await :resolve="loaded.slow">
      <template #fallback><p id="waiting">Waiting</p></template>
      <template #default><button id="late" type="button" @click="late++">Late</button></template>
    </Await>
    <p id="out">first: {{ first }}, late: {{ late }}</p>
  </main>
</template>
