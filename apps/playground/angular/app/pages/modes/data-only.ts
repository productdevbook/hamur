import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

const listRows = () => [
  { id: 1, label: "Visits" },
  { id: 2, label: "Signups" },
]

export const reads = { rows: read(listRows) }

export const meta = { ssr: "data-only" } satisfies PageMeta

@Component({
  template: `<main>
    <h1>data-only</h1>
    <ul>
      @for (row of data().rows; track row.id) {
        <li>{{ row.label }}</li>
      }
    </ul>
  </main>`,
})
export default class DataOnly {
  readonly data = injectData(reads)
}
