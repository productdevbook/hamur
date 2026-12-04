import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"

export const search = {
  "~standard": {
    version: 1,
    vendor: "conformance",
    validate(input: Record<string, string | string[]>) {
      const page = input.page === undefined ? 1 : Number(input.page)
      return Number.isInteger(page) && page >= 1
        ? { value: { page } }
        : { issues: [{ message: "page must be a positive integer", path: ["page"] }] }
    },
  },
}

@Component({
  template: `<main>
    <h1>Posts</h1>
    <p>Page: {{ page() }}</p>
  </main>`,
})
export default class Posts {
  readonly route = injectRoute()

  page(): string {
    const page: unknown = (this.route().search as { page?: unknown }).page
    return `${typeof page} ${String(page)}`
  }
}
