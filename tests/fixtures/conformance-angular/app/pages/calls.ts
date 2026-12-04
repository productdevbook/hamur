import { Component } from "@angular/core"
import { Link, injectFetch } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Calls</h1>
    <p>Calls: {{ data.value()?.calls ?? "loading" }}</p>
    <p>Status: {{ status() }}</p>
    <a hamurLink="/about">About</a>
  </main>`,
})
export default class Calls {
  readonly data = injectFetch<{ calls: number }>("/api/count")

  status(): string {
    const status = this.data.status()
    return status === "resolved" ? "success" : status === "loading" || status === "reloading" ? "pending" : status
  }
}
