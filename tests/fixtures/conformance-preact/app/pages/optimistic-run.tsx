import { Form, useData, useForm, useOptimistic, read } from "@hamur/adapter-preact"
import type { PendingRun } from "hamur/app"
import { addRow, loadOptimisticRun } from "#server"

export const reads = { optimisticRun: read(loadOptimisticRun) }

export default function OptimisticRunPage() {
  const {
    optimisticRun: { rows },
  } = useData(reads)
  const form = useForm(addRow)
  const shown = useOptimistic<string[], PendingRun>(rows, (current, pending) => [
    ...current,
    ...pending.map((item) => `${(item.input as { title: string }).title} (saving)`),
  ])
  const failed = form.for("failing").result
  return (
    <main>
      <h1>Optimistic runs</h1>
      <ul>
        {shown.map((row, at) => (
          <li key={at}>{row}</li>
        ))}
      </ul>
      <p>{`Rows: ${shown.length}`}</p>
      <p>{`Form pending: ${form.pending}`}</p>
      <p>{`Failing pending: ${form.for("failing").pending}`}</p>
      <p>{`Failed: ${typeof failed === "object" ? failed.status : "none"}`}</p>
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
