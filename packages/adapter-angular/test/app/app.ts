import { Component } from "@angular/core"
import { Outlet } from "../../src/outlet.ts"

@Component({
  imports: [Outlet],
  template: `<div class="root"><p>App root</p><hamur-outlet /></div>`,
})
export default class AppRoot {}
