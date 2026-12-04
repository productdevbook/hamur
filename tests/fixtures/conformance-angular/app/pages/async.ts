import { Component } from "@angular/core"
import { injectFetch, injectHead } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>Async: {{ data.value()?.value ?? "loading" }}</h1>
  </main>`,
})
export default class Async {
  readonly data = injectFetch<{ value: string }>("/api/async")

  constructor() {
    injectHead({ script: [{ innerHTML: "window.marker=1" }] })
  }
}
