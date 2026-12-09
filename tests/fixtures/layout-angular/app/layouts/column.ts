import { Component } from "@angular/core"
import { Outlet } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  styles: [":host{display:contents}"],
  template: `<main><hamur-outlet /></main>`,
})
export default class ColumnLayout {}
