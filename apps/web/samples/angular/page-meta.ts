import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"

export const meta = { layout: "plain" } satisfies PageMeta

@Component({ template: `<h1>Admin</h1>` })
export default class Admin {
  constructor() {
    injectHead({ title: "Admin" })
  }
}
