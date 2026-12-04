import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Counter from "../../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<article>
    <h1>Island page</h1>
    <hamur-island [component]="counter" [props]="{ start: 2 }" on="visible" />
  </article>`,
})
export default class IslandPage {
  readonly counter = Counter
}
