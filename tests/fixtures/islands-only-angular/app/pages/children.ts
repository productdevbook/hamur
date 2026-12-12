import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Children from "#app/islands/vue/Children"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<main>
    <h1>Children</h1>
    <hamur-island [component]="children" [props]="{ start: 1 }" on="only"><p>child</p></hamur-island>
  </main>`,
})
export default class ChildrenPage {
  protected readonly children = Children
}
