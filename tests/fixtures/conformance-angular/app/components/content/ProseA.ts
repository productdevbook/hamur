import { Component, ElementRef, Renderer2, effect, inject, input } from "@angular/core"
import { injectLink } from "@hamur/adapter-angular"

@Component({ selector: "a", template: `<ng-content />`, host: { "data-prose-a": "" } })
export default class ProseA {
  readonly href = input("#")

  constructor() {
    const element = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement
    const renderer = inject(Renderer2)
    const link = injectLink(() => this.href())
    effect(() => {
      const attributes = this.href().startsWith("/") ? link().attrs : { href: this.href() }
      for (const [name, value] of Object.entries(attributes)) renderer.setAttribute(element, name, value)
    })
  }
}
