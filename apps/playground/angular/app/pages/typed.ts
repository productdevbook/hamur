import { Component } from "@angular/core"
import { Link, injectRoute } from "@hamur/adapter-angular"
import type { StandardSchemaV1 } from "hamur/server"

export const search: StandardSchemaV1<Record<string, unknown>, { page: number }> = {
  "~standard": {
    version: 1,
    vendor: "playground",
    validate(input) {
      const page = Number((input as Record<string, unknown>).page ?? 1)
      return Number.isInteger(page) && page >= 1
        ? { value: { page } }
        : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
    },
  },
}

@Component({
  imports: [Link],
  template: `<main>
    <h1>Typed routes</h1>
    <p>Page: {{ page() }}</p>
    <nav>
      <a hamurLink="/typed?page=1">Page 1</a> <a hamurLink="/typed?page=2">Page 2</a>
      <a hamurLink="/typed?page=0">Invalid page</a>
    </nav>
  </main>`,
})
export default class Typed {
  readonly route = injectRoute()

  page(): number {
    const route = this.route()
    return route.name === "typed" ? route.search.page : 0
  }
}
