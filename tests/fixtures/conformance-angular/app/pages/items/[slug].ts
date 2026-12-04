import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K63 slug item</h1>
    <p>K63 slug: {{ slug() }}</p>
  </main>`,
})
export default class SlugItem {
  readonly route = injectRoute()

  slug(): string {
    return String(this.route().params["slug"])
  }
}
