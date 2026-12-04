import { Component } from "@angular/core"
import { Link, Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<main>
    <h1>Parent</h1>
    <nav>
      <a hamurLink="/">Home</a> <a hamurLink="/parent/child">Child</a>
    </nav>
    <hamur-outlet />
  </main>`,
})
export default class Parent {}
