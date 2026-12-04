import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<section>
    <nav>K61 dash nav</nav>
    <hamur-outlet />
  </section>`,
})
export default class Dash {}
