import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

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
  readonly data = injectData<{ rows: Array<{ id: number; label: string }> }>()
}
