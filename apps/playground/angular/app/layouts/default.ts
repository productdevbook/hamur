import { Component, signal } from "@angular/core"
import { Outlet, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>
      <button type="button" (click)="count.set(count() + 1)">Layout count {{ count() }}</button>
    </header>
    <hamur-outlet />
  </div>`,
})
export default class DefaultLayout {
  readonly count = signal(0)

  constructor() {
    injectHead({ title: "Layout" })
  }
}
