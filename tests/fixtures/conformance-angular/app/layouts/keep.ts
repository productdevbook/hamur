import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Keep layout</header>
    @boundary {
      <hamur-outlet />
    } @error (let error = $error; let reset = $reset) {
      <p>Layout caught: {{ error.message }}</p>
    }
  </div>`,
})
export default class KeepLayout {}
