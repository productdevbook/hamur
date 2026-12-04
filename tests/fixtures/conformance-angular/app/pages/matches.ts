import { Component } from "@angular/core"
import { Link, Outlet, injectRouter } from "@hamur/adapter-angular"

export const meta = { layout: "matches" }

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>Matches</h1>
    <p><a hamurLink="/matches/child">Matches child</a></p>
    <p><a hamurLink="/matches">Matches parent</a></p>
    <button (click)="router.refresh('matches:parent')">Invalidate matches</button>
    <hamur-outlet />
  </section>`,
})
export default class Matches {
  readonly router = injectRouter()
}
