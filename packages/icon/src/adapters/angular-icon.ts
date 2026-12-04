import {
  Component,
  DestroyRef,
  ElementRef,
  HostAttributeToken,
  Injector,
  Renderer2,
  computed,
  effect,
  inject,
  input,
  runInInjectionContext,
  signal,
  untracked,
  type OnInit,
} from "@angular/core"
import { injectApp, injectHead, injectId, injectRuntimeConfig } from "@hamur/adapter-angular"
import type { SvgNode } from "hamur/adapter"
import { svgAttributes, svgValue } from "../render.ts"
import { iconHead, icons, type IconRenderView } from "../runtime/index.ts"
import type { IconDefaults, IconCustomize, IconMode } from "../types.ts"

/**
 * `<hamur-icon name="mdi:home" mode="svg" />`, an icon of a collection by name, drawn as `<svg>` from the sanitised
 * body, or as a `<span>` and one CSS rule, inside the `<hamur-icon>` element. The nodes are written with the renderer, as no template
 * can name an element the body decides; the props are taken off the host, and `aria-label` and `aria-labelledby` are
 * also written on the drawn element.
 */
@Component({
  selector: "hamur-icon",
  template: "",
  host: {
    "[attr.name]": "null",
    "[attr.size]": "null",
    "[attr.mode]": "null",
    "[attr.title]": "null",
    "[attr.customize]": "null",
  },
})
export class Icon implements OnInit {
  readonly name = input.required<string>()
  readonly size = input<string | number>()
  readonly mode = input<IconMode>()
  readonly title = input<string>()
  readonly customize = input<IconCustomize>()

  private readonly injector = inject(Injector)
  private readonly app = injectApp()
  private readonly config = injectRuntimeConfig().public as { icon?: IconDefaults }
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly renderer = inject(Renderer2)
  private readonly label = inject(new HostAttributeToken("aria-label"), { optional: true })
  private readonly labelledby = inject(new HostAttributeToken("aria-labelledby"), { optional: true })
  private readonly uid = injectId().replace(/[^\w-]/g, "_")
  private readonly answers = signal(icons.version())

  private readonly view = computed(() => {
    void this.answers()
    return icons.view(
      this.app,
      {
        name: this.name(),
        size: this.size(),
        mode: this.mode(),
        title: this.title(),
        customize: this.customize(),
        labelled: this.label !== null || this.labelledby !== null,
      },
      this.config.icon,
    )
  })

  constructor() {
    inject(DestroyRef).onDestroy(icons.subscribe(() => this.answers.set(icons.version())))
    effect(() => {
      const view = this.view()
      untracked(() => this.draw(view))
    })
  }

  ngOnInit(): void {
    runInInjectionContext(this.injector, () => injectHead(() => iconHead(this.view())))
  }

  private draw(view: IconRenderView): void {
    const { renderer, host } = this
    while (host.firstChild) renderer.removeChild(host, host.firstChild)
    const root = view.mode === "css" ? renderer.createElement("span") : renderer.createElement("svg", "svg")
    const attrs = { ...view.attrs }
    if (this.label !== null) attrs["aria-label"] = this.label
    if (this.labelledby !== null) attrs["aria-labelledby"] = this.labelledby
    for (const [name, value] of Object.entries(attrs)) renderer.setAttribute(root, name, value)
    if (view.mode === "svg") {
      if (view.title !== undefined) {
        const title = renderer.createElement("title", "svg")
        renderer.appendChild(title, renderer.createText(view.title))
        renderer.appendChild(root, title)
      }
      for (const node of view.nodes) renderer.appendChild(root, this.element(node))
    }
    renderer.appendChild(host, root)
  }

  private element(node: SvgNode): Node {
    if (typeof node === "string" || Array.isArray(node)) return this.renderer.createText(svgValue(node, this.uid))
    const element = this.renderer.createElement(node.tag, "svg")
    for (const [name, value] of Object.entries(svgAttributes(node, this.uid)))
      this.renderer.setAttribute(element, name, value)
    for (const child of node.children) this.renderer.appendChild(element, this.element(child))
    return element
  }
}
