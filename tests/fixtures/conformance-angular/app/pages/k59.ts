import { Component } from "@angular/core"
import { Link, Outlet, injectRouter, read } from "@hamur/adapter-angular"
import { loadK59 } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59: read(loadK59) }

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>K59</h1>
    <p><a hamurLink="/k59/child">K59 child</a></p>
    <p><a hamurLink="/k59">K59 parent</a></p>
    <button (click)="router.refresh(loadK59)">Refresh a</button>
    <button (click)="router.refresh()">Refresh all</button>
    <hamur-outlet />
  </section>`,
})
export default class K59 {
  readonly loadK59 = loadK59
  readonly router = injectRouter()
}
