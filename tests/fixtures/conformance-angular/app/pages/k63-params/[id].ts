import { Component } from "@angular/core"
import { injectRoute } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

const integer = {
  "~standard": {
    version: 1 as const,
    vendor: "k63",
    validate: (value: unknown) =>
      /^\d+$/.test(String(value)) ? { value: Number(value) } : { issues: [{ message: "not an integer" }] },
  },
}

export const meta = { params: { id: integer } } satisfies PageMeta

@Component({
  template: `<main>
    <h1>K63 params</h1>
    <p>K63 typed id: {{ typed() }}</p>
  </main>`,
})
export default class K63Params {
  readonly route = injectRoute()

  typed(): string {
    const id: unknown = this.route().params["id"]
    return `${typeof id} ${String(id)}`
  }
}
