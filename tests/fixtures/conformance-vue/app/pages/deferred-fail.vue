<script lang="ts">
import { loadDeferredFail, loadDeferredFailSlow } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = {
  deferredFail: read(loadDeferredFail),
  slow: read(loadDeferredFailSlow, undefined, { lazy: true }),
}
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import { computed } from "vue"

const loaded = useData(reads)
const data = computed(() => ({ ...loaded.value.deferredFail, slow: loaded.value.slow }))
</script>

<template>
  <main>
    <h1>K68 deferred fail</h1>
    <Await :resolve="data.slow">
      <template #fallback><p id="k68-waiting">K68 waiting</p></template>
      <template #default="{ value }"
        ><p id="k68-slow">K68 slow: {{ value }}</p></template
      >
      <template #error><p id="k68-error">K68 error</p></template>
    </Await>
  </main>
</template>
