<script module lang="ts">
  import { loadOptimisticRun } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { optimisticRun: read(loadOptimisticRun) }
</script>

<script lang="ts">
  import { Form, useData, useForm, useOptimistic } from "@hamur/adapter-svelte"
  import type { PendingRun } from "hamur/app"
  import { addRow } from "#server"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.optimisticRun
    },
  }
  const form = useForm(addRow)
  const shown = useOptimistic<string[], PendingRun>(
    () => data.value.rows,
    (current, pending) => [...current, ...pending.map((item) => `${(item.input as { title: string }).title} (saving)`)],
  )
  const failing = form.for("failing")
  const failed = $derived(failing.result)
</script>

<main>
  <h1>Optimistic runs</h1>
  <ul>
    {#each shown.value as row, at (at)}
      <li>{row}</li>
    {/each}
  </ul>
  <p>Rows: {shown.value.length}</p>
  <p>Form pending: {form.pending}</p>
  <p>Failing pending: {failing.pending}</p>
  <p>Failed: {typeof failed === "object" ? failed.status : "none"}</p>
  <Form action={addRow}>
    <input type="hidden" name="title" value="New row" />
    <button>Add row</button>
  </Form>
  <Form action={addRow} instance="failing">
    <input type="hidden" name="title" value="fail" />
    <button>Add failing row</button>
  </Form>
</main>
