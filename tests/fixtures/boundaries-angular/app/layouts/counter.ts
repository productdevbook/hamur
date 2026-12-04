import { Component, signal } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<section>
    <button type="button" (click)="count.set(count() + 1)">Layout count {{ count() }}</button>
    <hamur-outlet />
  </section>`,
})
export default class Counter {
  readonly count = signal(0)
}
