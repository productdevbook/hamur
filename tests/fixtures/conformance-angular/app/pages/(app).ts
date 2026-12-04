import { Component } from "@angular/core"
import { Outlet, injectData } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: k78auth } satisfies PageMeta

@Component({
  imports: [Outlet],
  template: `<section>
    <p>K62 group layout</p>
    <p>K62 group data: {{ json(data()) }}</p>
    <hamur-outlet />
  </section>`,
})
export default class AppGroup {
  readonly data = injectData()

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
