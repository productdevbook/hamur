<script lang="ts">
import type { PageMeta } from "hamur/app"
import { loadDeferred, loadDeferredSlow } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { deferred: read(loadDeferred), slow: read(loadDeferredSlow, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => ({ ...loaded.value.deferred, slow: loaded.value.slow }))
</script>

<template>
  <main>
    <h1>K68 deferred</h1>
    <p id="k68-fast">K68 fast: {{ data.fast }}</p>
    <Await :resolve="data.slow">
      <template #fallback><p id="k68-waiting">K68 waiting</p></template>
      <template #default="{ value }"
        ><p id="k68-slow">K68 slow: {{ value }}</p></template
      >
    </Await>
  </main>
</template>
