import { Component } from "@angular/core"
import { Link, injectLayout } from "@hamur/adapter-angular"
import guest from "../middleware/guest.ts"

export const meta = { middleware: [guest] }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Guest page</h1>
    <p>Layout {{ text(layout().name) }}</p>
    <a hamurLink="/">Home</a>
  </main>`,
})
export default class Page {
  readonly layout = injectLayout()

  text(value: unknown): string {
    return String(value)
  }
}
