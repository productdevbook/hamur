import { Component } from "@angular/core"
import { Outlet, read } from "@hamur/adapter-angular"
import { getVisit } from "#server"

export const reads = { visit: read(getVisit) }

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Shelf</header>
    <hamur-outlet />
  </div>`,
})
export default class ShelfLayout {}
