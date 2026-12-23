import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { k77Chained } from "#server"

export const reads = { chained: read(k77Chained) }

@Component({
  template: `<main>
    <h1>K77 child</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K77Child {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
