import { Component, ElementRef, Renderer2, effect, inject, input } from "@angular/core"
import { formNode, type CmsFormProps, type FormField, type FormNode } from "../form.ts"

export type { CmsFormProps }

/**
 * A form of the site, which posts without a script; nothing for one the site does not have. Its elements are made with the renderer, so
 * Angular skips the host in hydration and the browser builds them again from the same fields.
 */
@Component({ selector: "hamur-cms-form", template: "", host: { ngSkipHydration: "true" } })
export class CmsForm {
  readonly form = input.required<string>()
  readonly action = input<string>()
  readonly fields = input<readonly FormField[]>()
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)

  constructor() {
    effect(() => {
      const [action, fields] = [this.action(), this.fields()]
      while (this.host.firstChild) this.renderer.removeChild(this.host, this.host.firstChild)
      const node = formNode({
        form: this.form(),
        ...(action === undefined ? {} : { action }),
        ...(fields === undefined ? {} : { fields }),
      })
      if (node) this.append(this.host, node)
    })
  }

  private append(parent: Node, node: FormNode): void {
    const { renderer } = this
    if (typeof node === "string") return renderer.appendChild(parent, renderer.createText(node))
    const [tag, attributes, ...children] = node
    const element = renderer.createElement(tag)
    for (const [name, value] of Object.entries(attributes))
      renderer.setAttribute(element, name, value === true ? "" : value)
    for (const child of children) this.append(element, child)
    renderer.appendChild(parent, element)
  }
}
