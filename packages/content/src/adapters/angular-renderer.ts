import {
  ApplicationRef,
  Component,
  DestroyRef,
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
  type ComponentRef,
  type Type,
} from "@angular/core"
import { injectApp } from "@hamur/adapter-angular"
import { MarkdownRenderer } from "@hamur/adapter-angular/markdown"
import { MarkdownTree } from "@hamur/adapter-angular/markdown-tree"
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
  /** Markdown components by kebab-case name, each in place of its file in `app/components/content`, and prose components by `Prose<Tag>` name; `false` registers none. */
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
    let shown:
      { tag: string; renderer: typeof MarkdownTree; wrapper: HTMLElement; ref: ComponentRef<MarkdownTree> } | undefined
    const remove = () => {
      if (!shown) return
      shown.ref.destroy()
      this.renderer.removeChild(this.host, shown.wrapper)
      shown = undefined
    }
    inject(DestroyRef).onDestroy(remove)
    effect(() => {
      const prepared = prepare<Type<unknown>>({
        value: this.value(),
        components: this.components(),
        defaults: DEFAULTS,
        excerpt: this.excerpt(),
        unwrap: this.unwrap(),
        edit: previewDraft(this.app),
      })
      const tag = this.tag()
      const renderer = this.components() === false ? MarkdownTree : MarkdownRenderer
      untracked(() => {
        if (!prepared) return remove()
        // A new value keeps the renderer, which shows the old document until the files of the new one are loaded.
        if (shown?.tag !== tag || shown.renderer !== renderer) remove()
        const created = !shown
        if (!shown) {
          const wrapper = this.renderer.createElement(tag) as HTMLElement
          const ref = createComponent(renderer, {
            hostElement: wrapper,
            environmentInjector: this.environment,
            elementInjector: this.injector,
          })
          shown = { tag, renderer, wrapper, ref }
        }
        const { wrapper, ref } = shown
        if (prepared.edit) this.renderer.setAttribute(wrapper, EDIT_ATTRIBUTE, prepared.edit)
        else this.renderer.removeAttribute(wrapper, EDIT_ATTRIBUTE)
        ref.setInput("value", prepared.root)
        ref.setInput("components", prepared.components)
        if (!created) return
        this.appRef.attachView(ref.hostView)
        this.renderer.appendChild(this.host, wrapper)
      })
    })
  }
}
