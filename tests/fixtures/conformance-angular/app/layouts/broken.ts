import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"
import { createError } from "hamur/app"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Broken layout</header>
    <hamur-outlet />
  </div>`,
})
export default class BrokenLayout {
  constructor() {
    throw createError({ status: 418, message: "layout teapot" })
  }
}
