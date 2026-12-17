import { Component } from "@angular/core"
import { Link, Outlet, injectLayoutSegments } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<section>
    <h1>Dash</h1>
    <nav>
      <a hamurLink="/dash/a">Open A</a>
      <a hamurLink="/dash/settings">Open Settings</a>
      <a hamurLink="/dash/broken">Open Broken</a>
      <a hamurLink="/dash/slow">Open Slow</a>
    </nav>
    <div id="main"><hamur-outlet /></div>
    <aside id="team"><hamur-outlet name="team" /></aside>
    <p>Team path: {{ team().join("/") || "none" }}</p>
    <hamur-outlet name="nope" />
  </section>`,
})
export default class Dash {
  readonly team = injectLayoutSegments("team")
}
