<script lang="ts">
import { loadOptimisticRun } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { optimisticRun: read(loadOptimisticRun) }
</script>

<script setup lang="ts">
import { computed } from "vue"
import { Form, useData, useForm, useOptimistic } from "@hamur/adapter-vue"
import type { PendingRun } from "hamur/app"
import { addRow } from "#server"

const loaded = useData(reads)
const data = computed(() => loaded.value.optimisticRun)
const form = useForm(addRow)
const shown = useOptimistic<string[], PendingRun>(
  () => data.value.rows,
  (current, pending) => [...current, ...pending.map((item) => `${(item.input as { title: string }).title} (saving)`)],
)
const failing = form.for("failing")
const failed = computed(() => {
  const value = failing.result
  return typeof value === "object" ? value.status : "none"
})
const formPending = computed(() => form.pending)
const failingPending = computed(() => failing.pending)
</script>

<template>
  <main>
    <h1>Optimistic runs</h1>
    <ul>
      <li v-for="(row, at) in shown" :key="at">{{ row }}</li>
    </ul>
    <p>Rows: {{ shown.length }}</p>
    <p>Form pending: {{ formPending }}</p>
    <p>Failing pending: {{ failingPending }}</p>
    <p>Failed: {{ failed }}</p>
    <Form :action="addRow">
      <input type="hidden" name="title" value="New row" />
      <button>Add row</button>
    </Form>
    <Form :action="addRow" instance="failing">
      <input type="hidden" name="title" value="fail" />
      <button>Add failing row</button>
    </Form>
  </main>
</template>
