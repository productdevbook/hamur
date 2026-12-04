import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K77 away</h1>
    <p>Data: {{ json(data()) }}</p>
  </main>`,
})
export default class K77Away {
  readonly data = injectData()

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
