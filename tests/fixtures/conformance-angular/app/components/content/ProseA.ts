import { Component, ElementRef, Renderer2, effect, inject, input } from "@angular/core"
import { injectApp, injectLink } from "@hamur/adapter-angular"
import { linkDefaultsOf } from "hamur/adapter"

// @hamur/content/angular imports this file, so importing its ProseA here would be a cycle.
@Component({ selector: "a", template: `<ng-content />`, host: { "data-prose-a": "" } })
export default class ProseA {
  readonly href = input("#")

  constructor() {
    const element = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement
    const renderer = inject(Renderer2)
    const { activeClass, exactActiveClass } = linkDefaultsOf(injectApp())
    const link = injectLink(() => this.href())
    let marked: string[] = []
    effect(() => {
      const slot = this.href().startsWith("/") ? link() : undefined
      for (const [name, value] of Object.entries(slot ? slot.attrs : { href: this.href() }))
        renderer.setAttribute(element, name, value)
      const classes = [slot?.active && activeClass, slot?.exact && exactActiveClass].flatMap((name) =>
        name ? name.split(/\s+/).filter(Boolean) : [],
      )
      for (const name of marked) if (!classes.includes(name)) renderer.removeClass(element, name)
      for (const name of classes) renderer.addClass(element, name)
      marked = classes
    })
  }
}
