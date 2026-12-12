import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Shown from "#app/islands/vue/Shown"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<main>
    <h1>Visible</h1>
    <hamur-island [component]="shown" [props]="{ start: 1 }" on="visible" />
  </main>`,
})
export default class VisiblePage {
  protected readonly shown = Shown
}
