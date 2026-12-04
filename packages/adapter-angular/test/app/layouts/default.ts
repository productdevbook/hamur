import { Component } from "@angular/core"
import { Outlet } from "../../../src/outlet.ts"

@Component({
  imports: [Outlet],
  template: `<div class="layout"><header>Layout</header><hamur-outlet /></div>`,
})
export default class DefaultLayout {}
