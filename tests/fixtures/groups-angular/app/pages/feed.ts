import { Component } from "@angular/core"
import { Link, Outlet, injectRoute } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<section id="feed">
    <h1>Feed</h1>
    <p>Feed path {{ route().path }}</p>
    <a hamurLink="/photo/1">Open photo 1</a>
    <a hamurLink="/photo/2" mask="/photo/9">Open photo 2 masked</a>
    <hamur-outlet name="modal" />
  </section>`,
})
export default class Feed {
  readonly route = injectRoute()
}
