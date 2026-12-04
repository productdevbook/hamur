import { Component } from "@angular/core"
import { Link, injectFetch, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Head leak</h1>
    <p>Hello: {{ data.value()?.hello ?? "loading" }}</p>
    <a hamurLink="/about">About</a>
  </main>`,
})
export default class HeadLeak {
  readonly data = injectFetch<{ hello: string }>("/api/hello")

  constructor() {
    injectHead({ meta: [{ name: "k32" }] })
  }
}
