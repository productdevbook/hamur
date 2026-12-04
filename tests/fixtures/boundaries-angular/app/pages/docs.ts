import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<section>
    <nav>Docs nav</nav>
    <hamur-outlet />
  </section>`,
})
export default class Docs {}
