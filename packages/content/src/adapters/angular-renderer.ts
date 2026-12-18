import {
  ApplicationRef,
  Component,
  ElementRef,
  EnvironmentInjector,
  Injector,
  Renderer2,
  booleanAttribute,
  createComponent,
  effect,
  inject,
  input,
  untracked,
  type Type,
} from "@angular/core"
import { MarkdownRenderer, injectApp } from "@hamur/adapter-angular"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE } from "./edit.ts"
import { DEFAULTS } from "./angular-prose.ts"
import { prepare } from "./prose.ts"

/**
 * A page entry's body, or a Markdown AST, through `MarkdownRenderer` in a wrapper element: `<hamur-content [value]="page()" />`.
 * Each element renders through the default prose component of its tag, which an app's `Prose<Tag>` file or `components` replaces. The
 * elements are made with the renderer, so Angular skips the host in hydration and the browser builds them again from the same AST.
 */
@Component({ selector: "hamur-content", template: "", host: { ngSkipHydration: "true" } })
export class ContentRenderer {
  /** A page entry, which renders its `body`, or a Markdown AST. */
  readonly value = input<PageFields | MdRoot>()
  /** Markdown components by kebab-case name and prose components by `Prose<Tag>` name; `false` registers none. */
  readonly components = input<Record<string, Type<unknown>> | false>()
  /** The wrapper element; `"div"` by default. */
  readonly tag = input("div")
  /** Renders the entry's `excerpt` instead of its `body`. */
  readonly excerpt = input(false, { transform: booleanAttribute })
  /** Space-separated tags whose element is dropped and whose children are kept. */
  readonly unwrap = input<string>()

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)
  private readonly injector = inject(Injector)
  private readonly environment = inject(EnvironmentInjector)
  private readonly appRef = inject(ApplicationRef)
  private readonly app = injectApp()

  constructor() {
    effect((onCleanup) => {
      const prepared = prepare<Type<unknown>>({
        value: this.value(),
        components: this.components(),
        defaults: DEFAULTS,
        excerpt: this.excerpt(),
        unwrap: this.unwrap(),
        edit: previewDraft(this.app),
      })
      const tag = this.tag()
      if (!prepared) return
      untracked(() => {
        const wrapper = this.renderer.createElement(tag)
        if (prepared.edit) this.renderer.setAttribute(wrapper, EDIT_ATTRIBUTE, prepared.edit)
        const ref = createComponent(MarkdownRenderer, {
          hostElement: wrapper,
          environmentInjector: this.environment,
          elementInjector: this.injector,
        })
        ref.setInput("value", prepared.root)
        ref.setInput("components", prepared.components)
        this.appRef.attachView(ref.hostView)
        this.renderer.appendChild(this.host, wrapper)
        onCleanup(() => {
          ref.destroy()
          this.renderer.removeChild(this.host, wrapper)
        })
      })
    })
  }
}
