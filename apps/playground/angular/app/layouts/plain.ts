import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Plain layout</header>
    <hamur-outlet />
  </div>`,
})
export default class PlainLayout {}
