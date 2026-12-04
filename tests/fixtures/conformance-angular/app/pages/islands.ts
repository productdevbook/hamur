import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"
import Only from "../islands/Only.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<article>
    <h1>K70 islands</h1>
    <hamur-island [component]="only" on="only" [fallback]="onlyFallback" />
    <ng-template #onlyFallback><p id="k70-only-fallback">K70 only fallback</p></ng-template>
    <div style="height: 3000px"></div>
    <hamur-island [component]="counter" [props]="{ start: 0 }" on="visible" />
  </article>`,
})
export default class K70Islands {
  readonly only = Only
  readonly counter = Counter
}
