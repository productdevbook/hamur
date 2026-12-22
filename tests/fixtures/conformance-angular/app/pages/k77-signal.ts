import { Component } from "@angular/core"
import { injectData, read, searchParam } from "@hamur/adapter-angular"
import { k77Aborted } from "#server"

export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }

@Component({
  template: `<main>
    <h1>K77 signal</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K77Signal {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
