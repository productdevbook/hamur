import { Component } from "@angular/core"
import { Link, injectLayout } from "@hamur/adapter-angular"
import hold from "../middleware/hold.ts"

export const meta = { middleware: [hold] }

@Component({
  imports: [Link],
  template: `<main>
    <h1>Held page</h1>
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
