import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Dynamic from "#app/islands/vue/Dynamic"
import Elsewhere from "#app/islands/vue/Elsewhere"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<main>
    <h1>Kept</h1>
    <hamur-island [component]="elsewhere" [props]="{ start: listed.length }" on="only" />
    <hamur-island [component]="dynamic" [props]="{ start: 3 }" [on]="mode" />
  </main>`,
})
export default class KeptPage {
  protected readonly elsewhere = Elsewhere
  protected readonly dynamic = Dynamic
  protected readonly mode = "only"
  protected readonly listed = [this.elsewhere]
}
