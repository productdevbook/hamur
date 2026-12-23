import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { k77Missing } from "#server"

export const reads = { value: read(k77Missing) }

@Component({
  template: `<main>
    <h1>K77 missing</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K77Missing {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
