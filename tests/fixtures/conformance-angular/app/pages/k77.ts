import { Component } from "@angular/core"
import { Link, Outlet, injectData, read } from "@hamur/adapter-angular"
import { k77Read } from "#server"

export const reads = { value: read(k77Read, { from: "k77" }) }

@Component({
  imports: [Link, Outlet],
  template: `<main>
    <h1>K77</h1>
    <p>Data: {{ json(data()) }}</p>
    <p><a hamurLink="/k77/child">K77 child</a></p>
    <p><a hamurLink="/k77/other">K77 other</a></p>
    <hamur-outlet />
  </main>`,
})
export default class K77 {
  readonly data = injectData(reads)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
