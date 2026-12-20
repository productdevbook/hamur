import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  Renderer2,
  createComponent,
  effect,
  inject,
  input,
  reflectComponentType,
  untracked,
  type ComponentRef,
  type Type,
} from "@angular/core"
import {
  linkAttributes,
  linkDefaultsOf,
  linkPrefetchProps,
  markdownLink,
  markdownProse,
  markdownView,
} from "hamur/adapter"
import type { MdView, MdViewComponent } from "hamur/adapter"
import type { MarkdownDocument, MdNode, MdProps } from "hamur/markdown"
import { HAMUR_APP, HAMUR_HREF, detachedHref } from "./context.ts"

export interface MarkdownTreeProps {
  /** A Markdown AST node, a list of nodes, or a document, which renders its `ast`. */
  value: MdNode | MdNode[] | MarkdownDocument
  /** Components by Markdown component name (kebab case); each gets the node's props, its default slot and a slot per named slot. */
  components?: Record<string, Type<unknown>>
  /** Renders `html` nodes, writing what it returns as their inner HTML; without it they are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. */
  raw?: (html: string) => string | { readonly __brand: "TrustedHTML" }
}

type Components = Record<string, Type<unknown>>

/** A document and the components of its names. */
export interface ShownDocument {
  value: MarkdownTreeProps["value"]
  components: Components
}

const camelize = (name: string) => name.replace(/-(\w)/g, (_, char: string) => char.toUpperCase())
const SLOT = /^\[(?:slot=)?["']?([\w-]+)["']?\]$|^([\w-]+)$/

/**
 * Renders the Markdown AST as elements: an internal link as the anchor `Link` writes, a component node as its component
 * in `components` (its props as inputs, the others as attributes; its default slot and each named slot projected into the `ng-content`
 * whose selector is the slot's name, as `[name]` or `[slot=name]`). The elements are made with the renderer, so Angular skips
 * the host in hydration and the browser builds them again from the same AST.
 */
@Component({ selector: "hamur-markdown", template: "", host: { ngSkipHydration: "true" } })
export class MarkdownTree {
  readonly value = input.required<MarkdownTreeProps["value"]>()
  readonly components = input<Components | false>()
  readonly raw = input<MarkdownTreeProps["raw"]>()
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)
  protected readonly app = inject(HAMUR_APP)
  private readonly resolve = inject(HAMUR_HREF, { optional: true }) ?? detachedHref
  private readonly injector = inject(Injector)
  private readonly environment = inject(EnvironmentInjector)
  private readonly appRef = inject(ApplicationRef)

  constructor() {
    let remove = () => {}
    inject(DestroyRef).onDestroy(() => remove())
    effect(() => {
      const raw = this.raw()
      const shown = this.shown()
      if (!shown) return
      const prose = markdownProse(shown.value, shown.components, { html: raw !== undefined })
      const views = markdownView(prose.value, { html: raw !== undefined, components: prose.components })
      const refs: Array<ComponentRef<unknown>> = []
      untracked(() => {
        remove()
        for (const view of views) this.append(this.host, view, raw, prose.components, refs)
      })
      remove = () => {
        for (const ref of refs) ref.destroy()
        while (this.host.firstChild) this.renderer.removeChild(this.host, this.host.firstChild)
      }
    })
  }

  /** What to render now; `undefined` keeps what is on screen. */
  protected shown(): ShownDocument | undefined {
    return { value: this.value(), components: this.components() || {} }
  }

  private append(
    parent: Node,
    view: MdView,
    raw: MarkdownTreeProps["raw"],
    components: Components,
    refs: Array<ComponentRef<unknown>>,
  ): void {
    const renderer = this.renderer
    if (typeof view === "string") return renderer.appendChild(parent, renderer.createText(view))
    if ("html" in view) {
      const element = renderer.createElement("hamur-html")
      renderer.setStyle(element, "display", "contents")
      renderer.setProperty(element, "innerHTML", raw!(view.html))
      return renderer.appendChild(parent, element)
    }
    if ("component" in view) return this.appendComponent(parent, view, raw, components, refs)
    const link = markdownLink(view)
    const element = renderer.createElement(view.tag)
    if (link) {
      const defaults = linkDefaultsOf(this.app)
      const attributes = linkAttributes({
        href: this.resolve(link.to),
        external: false,
        ...linkPrefetchProps({}, defaults),
        replace: false,
        pendingClass: defaults.pendingClass,
        trim: false,
        prefetchedClass: defaults.prefetchedClass,
        prefetchDelay: defaults.prefetchDelay,
        externalRelAttribute: defaults.externalRelAttribute,
      })
      for (const [name, value] of Object.entries({ ...link.attrs, ...attributes }))
        renderer.setAttribute(element, name, value === true ? "" : value)
    } else
      for (const [name, value] of Object.entries(view.attrs))
        renderer.setAttribute(element, name, value === true ? "" : value)
    for (const child of view.children) this.append(element, child, raw, components, refs)
    renderer.appendChild(parent, element)
  }

  private appendComponent(
    parent: Node,
    view: MdViewComponent,
    raw: MarkdownTreeProps["raw"],
    components: Components,
    refs: Array<ComponentRef<unknown>>,
  ): void {
    const renderer = this.renderer
    const component = Object.hasOwn(components, view.component) ? components[view.component] : undefined
    const nodes = (views: MdView[]): Node[] => {
      const holder = renderer.createElement("div")
      for (const child of views) this.append(holder, child, raw, components, refs)
      return Array.from(holder.childNodes)
    }
    if (!component) {
      if (!view.attrs) {
        for (const child of view.children) this.append(parent, child, raw, components, refs)
        return
      }
      const element = renderer.createElement(view.component)
      for (const [name, value] of Object.entries(view.attrs))
        renderer.setAttribute(element, name, value === true ? "" : value)
      for (const child of view.children) this.append(element, child, raw, components, refs)
      return renderer.appendChild(parent, element)
    }
    const mirror = reflectComponentType(component)
    const declared = new Set(mirror?.inputs.map((input) => input.templateName))
    const entries = Object.entries(view.props as MdProps)
    const [element] = markdownView([
      "span",
      Object.fromEntries(entries.filter(([name]) => !declared.has(camelize(name)))),
    ]) as Array<{ attrs: Record<string, string | true> }>
    const slots = new Map<string, Node[]>()
    for (const [name, views] of Object.entries(view.slots)) slots.set(name, nodes(views))
    const content = nodes(view.children)
    const ref = createComponent(component, {
      environmentInjector: this.environment,
      elementInjector: this.injector,
      projectableNodes: (mirror?.ngContentSelectors ?? []).map((selector) => {
        const named = SLOT.exec(selector)
        const name = named?.[1] ?? named?.[2]
        return selector === "*" ? content : name !== undefined ? (slots.get(name) ?? []) : []
      }),
    })
    for (const [name, value] of entries) if (declared.has(camelize(name))) ref.setInput(camelize(name), value)
    const host = ref.location.nativeElement as HTMLElement
    const style = view.component.startsWith("prose:") ? view.props.style : undefined
    const attrs: Record<string, string | true> = { ...element?.attrs, ...(typeof style === "string" ? { style } : {}) }
    for (const [name, value] of Object.entries(attrs)) renderer.setAttribute(host, name, value === true ? "" : value)
    this.appRef.attachView(ref.hostView)
    refs.push(ref)
    renderer.appendChild(parent, host)
  }
}
