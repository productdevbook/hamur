import { Component } from "@angular/core"
import { Link, Outlet, injectRouter } from "@hamur/adapter-angular"

export const meta = { layout: "k59" }

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>K59</h1>
    <p><a hamurLink="/k59/child">K59 child</a></p>
    <p><a hamurLink="/k59">K59 parent</a></p>
    <button (click)="router.refresh('k59:a')">Refresh a</button>
    <button (click)="router.refresh()">Refresh all</button>
    <hamur-outlet />
  </section>`,
})
export default class K59 {
  readonly router = injectRouter()
}
