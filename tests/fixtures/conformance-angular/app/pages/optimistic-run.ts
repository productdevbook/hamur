import { Component, computed } from "@angular/core"
import { Form, injectData, injectForm, injectOptimistic, read } from "@hamur/adapter-angular"
import type { PendingRun } from "hamur/app"
import { addRow, loadOptimisticRun } from "#server"

export const reads = { optimisticRun: read(loadOptimisticRun) }

@Component({
  imports: [Form],
  template: `<main>
    <h1>Optimistic runs</h1>
    <ul>
      @for (row of shown(); track $index) {
        <li>{{ row }}</li>
      }
    </ul>
    <p>Rows: {{ shown().length }}</p>
    <p>Form pending: {{ form.pending() }}</p>
    <p>Failing pending: {{ failing.pending() }}</p>
    <p>Failed: {{ failed() }}</p>
    <form [hamurForm]="addRow">
      <input type="hidden" name="title" value="New row" />
      <button>Add row</button>
    </form>
    <form [hamurForm]="addRow" instance="failing">
      <input type="hidden" name="title" value="fail" />
      <button>Add failing row</button>
    </form>
  </main>`,
})
export default class OptimisticRun {
  readonly addRow = addRow
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().optimisticRun)
  readonly form = injectForm(addRow)
  readonly shown = injectOptimistic<string[], PendingRun>(
    () => this.data().rows,
    (current, pending) => [...current, ...pending.map((item) => `${(item.input as { title: string }).title} (saving)`)],
  )
  readonly failing = this.form.for("failing")
  readonly failed = computed(() => {
    const value: unknown = this.failing.result()
    return typeof value === "object" && value !== null ? (value as { status?: unknown }).status : "none"
  })
}
