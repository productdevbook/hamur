import { Component } from "@angular/core"
import { Outlet } from "../../../src/index.ts"

@Component({
  imports: [Outlet],
  template: `<section>
    <p>Main</p>
    <aside><hamur-outlet name="aside" context="from the page" /></aside>
    <hamur-outlet name="missing" />
    <hamur-outlet />
  </section>`,
})
export default class Slots {}
