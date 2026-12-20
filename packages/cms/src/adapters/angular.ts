import { Component, ElementRef, Renderer2, effect, inject, input } from "@angular/core"
import { commentsNode, type CmsCommentList, type CmsCommentsProps } from "../comments.ts"
import { formNode, type CmsFormProps, type FormField, type FormNode } from "../form.ts"

export type { CmsCommentsProps, CmsFormProps }

function append(renderer: Renderer2, parent: Node, node: FormNode): void {
  if (typeof node === "string") return renderer.appendChild(parent, renderer.createText(node))
  const [tag, attributes, ...children] = node
  const element = renderer.createElement(tag)
  for (const [name, value] of Object.entries(attributes))
    renderer.setAttribute(element, name, value === true ? "" : value)
  for (const child of children) append(renderer, element, child)
  renderer.appendChild(parent, element)
}

function draw(renderer: Renderer2, host: HTMLElement, node: FormNode | undefined): void {
  while (host.firstChild) renderer.removeChild(host, host.firstChild)
  if (node) append(renderer, host, node)
}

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
      const node = formNode({
        form: this.form(),
        ...(action === undefined ? {} : { action }),
        ...(fields === undefined ? {} : { fields }),
      })
      draw(this.renderer, this.host, node)
    })
  }
}

/**
 * The comments of an entry and the form that leaves one, which posts without a script, from what `useComments` gave; nothing where there
 * are none and none can be sent. Angular skips its host in hydration, as that of `CmsForm`.
 */
@Component({ selector: "hamur-cms-comments", template: "", host: { ngSkipHydration: "true" } })
export class CmsComments {
  readonly comments = input.required<CmsCommentList>()
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)

  constructor() {
    effect(() => draw(this.renderer, this.host, commentsNode({ comments: this.comments() })))
  }
}
