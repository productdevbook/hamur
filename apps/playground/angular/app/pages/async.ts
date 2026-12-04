import { Component } from "@angular/core"
import { Link, injectFetch } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Async: {{ data.value()?.value ?? "loading" }}</h1>
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class Async {
  readonly data = injectFetch<{ value: string }>("/api/async")
}
