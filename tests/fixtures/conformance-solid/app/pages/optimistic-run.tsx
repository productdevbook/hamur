import { For } from "solid-js"
import { Form, useData, useForm, useOptimistic, read } from "@hamur/adapter-solid"
import type { PendingRun } from "hamur/app"
import { addRow, loadOptimisticRun } from "#server"

export const reads = { optimisticRun: read(loadOptimisticRun) }

export default function OptimisticRunPage() {
  const loaded = useData(reads)
  const data = () => loaded().optimisticRun
  const form = useForm(addRow)
  const shown = useOptimistic<string[], PendingRun>(
    () => data().rows,
    (current, pending) => [...current, ...pending.map((item) => `${(item.input as { title: string }).title} (saving)`)],
  )
  const failed = () => form.for("failing").result()
  const status = () => {
    const value = failed()
    return typeof value === "object" ? value.status : "none"
  }
  return (
    <main>
      <h1>Optimistic runs</h1>
      <ul>
        <For each={shown()}>{(row) => <li>{row}</li>}</For>
      </ul>
      <p>{`Rows: ${shown().length}`}</p>
      <p>{`Form pending: ${form.pending()}`}</p>
      <p>{`Failing pending: ${form.for("failing").pending()}`}</p>
      <p>{`Failed: ${status()}`}</p>
      <Form action={addRow}>
        <input type="hidden" name="title" value="New row" />
        <button>Add row</button>
      </Form>
      <Form action={addRow} instance="failing">
        <input type="hidden" name="title" value="fail" />
        <button>Add failing row</button>
      </Form>
    </main>
  )
}
