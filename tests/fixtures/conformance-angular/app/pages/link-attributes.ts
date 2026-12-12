import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Link attributes</h1>
    <a
      hamurLink="/about"
      replace
      prefetchOn="visibility"
      [viewTransition]="true"
      pendingClass="busy"
      prefetchedClass="ready"
      [scroll]="false"
      [prefetchDelay]="150"
      mask="/"
      [unmaskOnReload]="false"
      >Attributes probe</a
    >
  </main>`,
})
export default class LinkAttributes {}
