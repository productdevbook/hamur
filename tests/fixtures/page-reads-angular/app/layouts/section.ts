import { Component, signal } from "@angular/core"
import { Link, Outlet, injectData, param, read } from "@hamur/adapter-angular"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}

@Component({
  imports: [Link, Outlet],
  template: `<div>
    <header>Layout: {{ data().post.name }}, visit {{ data().visit.run }}</header>
    <p>Clicks: {{ clicks() }} in {{ data().post.name }}</p>
    <button type="button" (click)="clicks.set(clicks() + 1)">Add</button>
    <nav><a hamurLink="/">Home</a></nav>
    <hamur-outlet />
  </div>`,
})
export default class SectionLayout {
  readonly data = injectData(reads)
  readonly clicks = signal(0)
}
