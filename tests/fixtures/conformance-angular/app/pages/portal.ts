import { Component, ElementRef, afterNextRender, inject } from "@angular/core"

/** Teleports: a node moved to `body` in `afterNextRender`, inside `@defer (on immediate)`. */
@Component({ selector: "app-portaled", template: `<p id="p">portaled</p>` })
class Portaled {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    afterNextRender(() => document.body.append(host.firstElementChild!))
  }
}

@Component({
  imports: [Portaled],
  template: `<main>
    <h1>Portal</h1>
    @defer (on immediate) {
      <app-portaled />
    }
  </main>`,
})
export default class Portal {}
