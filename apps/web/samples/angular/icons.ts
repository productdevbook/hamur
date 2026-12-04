import { Component } from "@angular/core"
import { Icon } from "@hamur/icon/angular"

@Component({
  imports: [Icon],
  template: `<nav>
    <hamur-icon name="mdi:home" />
    <hamur-icon name="i-mdi-menu" mode="css" [size]="24" />
    <hamur-icon name="logo" title="Hamur" />
  </nav>`,
})
export default class Nav {}
