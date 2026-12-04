import { Component } from "@angular/core"
import { Outlet, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header class="styled-keyed styled-plain">Styled layout</header>
    <hamur-outlet />
  </div>`,
})
export default class StyledLayout {
  constructor() {
    injectHead({
      style: [
        { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
        { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
      ],
    })
  }
}
