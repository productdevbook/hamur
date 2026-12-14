import { Component } from "@angular/core"
import { Outlet, injectError, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  exportAs: "conformanceLayout",
  template: `<div>
    <header>Conformance</header>
    @if (error(); as shown) {
      <p>K61 layout error {{ shown.status }}</p>
    }
    <hamur-outlet />
  </div>`,
})
export default class DefaultLayout {
  readonly error = injectError()

  constructor() {
    injectHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  }
}
