import { Component } from "@angular/core"
import { Link, injectLayout } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Home page</h1>
    <p>Layout {{ text(layout().name) }}</p>
    <a hamurLink="/guest">Guest</a>
    <a hamurLink="/held?late=1">Late</a>
    <a hamurLink="/held">Held</a>
  </main>`,
})
export default class Page {
  readonly layout = injectLayout()

  text(value: unknown): string {
    return String(value)
  }
}
