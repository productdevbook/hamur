import { Component, input } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Guest layout</header>
    <p>Collapsed {{ text(collapsed()) }}</p>
    <hamur-outlet />
  </div>`,
})
export default class GuestLayout {
  readonly collapsed = input<boolean>()

  text(value: unknown): string {
    return String(value)
  }
}
