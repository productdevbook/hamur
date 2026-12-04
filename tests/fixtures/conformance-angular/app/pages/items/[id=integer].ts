import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K63 integer item</h1>
    <p>K63 id: {{ id() }}</p>
  </main>`,
})
export default class IntegerItem {
  readonly route = injectRoute()

  id(): string {
    return String(this.route().params["id"])
  }
}
