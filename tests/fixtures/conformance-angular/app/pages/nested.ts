import { Component } from "@angular/core"
import { Link, Outlet, injectData } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <p>Parent</p>
    <p>Parent data: {{ json(data()) }}</p>
    <p><a hamurLink="/nested/child">Child</a></p>
    <p><a hamurLink="/nested">Parent</a></p>
    <hamur-outlet />
  </section>`,
})
export default class Nested {
  readonly data = injectData()

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
