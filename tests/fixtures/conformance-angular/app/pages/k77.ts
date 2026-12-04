import { Component } from "@angular/core"
import { Link, Outlet, injectData } from "@hamur/adapter-angular"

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
  readonly data = injectData()

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
