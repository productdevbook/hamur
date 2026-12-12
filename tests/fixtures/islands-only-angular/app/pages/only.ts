import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Only from "#app/islands/vue/Only"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<main>
    <h1>Only</h1>
    <hamur-island [component]="only" [props]="{ start: 1 }" on="only" [fallback]="loading" />
    <ng-template #loading><p id="only-vue-fallback">Loading vue</p></ng-template>
  </main>`,
})
export default class OnlyPage {
  protected readonly only = Only
}
