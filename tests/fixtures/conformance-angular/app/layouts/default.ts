import { Component } from "@angular/core"
import { Outlet, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Conformance</header>
    <hamur-outlet />
  </div>`,
})
export default class DefaultLayout {
  constructor() {
    injectHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  }
}
