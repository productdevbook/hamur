import { Component } from "@angular/core"
import { Outlet } from "../../../src/outlet.ts"

@Component({
  imports: [Outlet],
  template: `<section>
    <nav>Parent nav</nav>
    <hamur-outlet />
  </section>`,
})
export default class Parent {}
