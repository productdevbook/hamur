import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Default layout</header>
    <hamur-outlet />
  </div>`,
})
export default class DefaultLayout {}
