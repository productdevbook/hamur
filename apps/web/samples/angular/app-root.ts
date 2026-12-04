import { Component, signal } from "@angular/core"
import { Link, Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<div>
    <button type="button" (click)="count.set(count() + 1)">Clicked {{ count() }}</button>
    <nav>
      <a hamurLink="/">Home</a> <a hamurLink="/about">About</a>
    </nav>
    <hamur-outlet />
  </div>`,
})
export default class App {
  readonly count = signal(0)
}
