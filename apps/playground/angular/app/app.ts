import { Component, signal } from "@angular/core"
import { Link, Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<div class="root">
    <p>
      <button type="button" (click)="count.set(count() + 1)">App root count {{ count() }}</button>
    </p>
    <nav><a hamurLink="/">Home</a> <a hamurLink="/about">About</a></nav>
    <hamur-outlet />
  </div>`,
})
export default class AppRoot {
  readonly count = signal(0)
}
