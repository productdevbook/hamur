import { Component } from "@angular/core"
import { Link, Outlet, injectRouter, read } from "@hamur/adapter-angular"
import { loadMatches } from "#server"

export const meta = { layout: "matches" }

export const reads = { matches: read(loadMatches) }

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>Matches</h1>
    <p><a hamurLink="/matches/child">Matches child</a></p>
    <p><a hamurLink="/matches">Matches parent</a></p>
    <button (click)="router.refresh(loadMatches)">Invalidate matches</button>
    <hamur-outlet />
  </section>`,
})
export default class Matches {
  readonly loadMatches = loadMatches
  readonly router = injectRouter()
}
