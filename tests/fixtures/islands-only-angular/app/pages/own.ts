import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Own from "../islands/Own.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<main>
    <h1>Own</h1>
    <hamur-island [component]="own" [props]="{ start: 1 }" [on]="'only'" [fallback]="loading" />
    <ng-template #loading><p id="own-fallback">Loading own</p></ng-template>
  </main>`,
})
export default class OwnPage {
  readonly own = Own
}
