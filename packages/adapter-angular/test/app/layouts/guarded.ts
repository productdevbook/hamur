import { Component } from "@angular/core"
import { Outlet } from "../../../src/outlet.ts"

@Component({
  imports: [Outlet],
  template: `<div class="layout">
    <header>Guarded layout</header>
    @boundary {
      <hamur-outlet />
    } @error (let error = $error; let reset = $reset) {
      <p>Layout caught: {{ error.message }}</p>
    }
  </div>`,
})
export default class GuardedLayout {}
