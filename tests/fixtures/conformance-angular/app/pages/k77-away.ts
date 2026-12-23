import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { k77Away } from "#server"

export const reads = { value: read(k77Away) }

@Component({
  template: `<main>
    <h1>K77 away</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K77Away {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
