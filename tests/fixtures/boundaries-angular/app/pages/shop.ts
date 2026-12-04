import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<section>
    <nav>Shop nav</nav>
    <hamur-outlet />
  </section>`,
})
export default class Shop {}
