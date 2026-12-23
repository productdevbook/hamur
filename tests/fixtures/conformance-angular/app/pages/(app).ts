import { Component, computed } from "@angular/core"
import { Outlet, injectData, read } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import k78auth from "../middleware/k78auth.ts"
import { loadK62App } from "#server"

export const reads = { k62App: read(loadK62App) }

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
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().k62App)

  json(value: unknown): string {
    return JSON.stringify(value)
  }
}
