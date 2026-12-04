import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

export const meta = { validate: (route) => /^\d+$/.test(String(route.params.id)) } satisfies PageMeta

@Component({
  template: `<main>
    <h1>K63 validate</h1>
    <p>K63 validated id: {{ id() }}</p>
  </main>`,
})
export default class K63Validate {
  readonly route = injectRoute()

  id(): string {
    return String(this.route().params["id"])
  }
}
