import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  PendingTasks,
  Renderer2,
  booleanAttribute,
  inject,
  input,
  type OnChanges,
  type OnInit,
  type TemplateRef,
  type Type,
} from "@angular/core"
import {
  connectIslands,
  DiagnosticError,
  ISLAND_ELEMENT,
  islandAttributes,
  isIslandReference,
  renderIsland,
} from "hamur/adapter"
import type { IslandComponent, IslandOn } from "hamur/adapter"
import { HAMUR_E4610 } from "hamur/diagnostics/adapter-angular/HAMUR_E4610"
import { injectId } from "./client-parts.ts"
import { HAMUR_APP, HAMUR_FAIL, onServer } from "./context.ts"

/** A component that writes its own nodes below its host: a template it renders there is a view the application checks. */
export abstract class HostWriter {
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  protected readonly renderer = inject(Renderer2)
  private readonly appRef = inject(ApplicationRef)
  private readonly injector = inject(Injector)
  private readonly destroyRef = inject(DestroyRef)

  protected append(template: TemplateRef<unknown>, into: Element = this.host): void {
    const view = template.createEmbeddedView({}, this.injector)
    this.appRef.attachView(view)
    for (const node of view.rootNodes) this.renderer.appendChild(into, node)
    this.destroyRef.onDestroy(() => view.destroy())
  }
}

/** The element the core's islands runtime reads, `<appId>-island` of the build; a token, so a test gives it another app id. */
export const HAMUR_ISLAND_ELEMENT = new InjectionToken<string>("hamur island element", {
  providedIn: "root",
  factory: () => ISLAND_ELEMENT,
})

/**
 * On an island page, or as an island of another library on any page, `component` rendered on the server as an application of its own inside `<hamur-island>`,
 * hydrated on its own in the browser; `fallback` is what the server renders under `on="only"`. Its template is empty: the island's
 * HTML is written below its host on the server and left as it is in the browser. The host is the core's element when the app id is
 * `hamur`; under another app id the host holds `<appId>-island`, which the runtime reads.
 */
@Component({ selector: "hamur-island", template: "" })
export class Island extends HostWriter implements OnChanges, OnInit {
  /** The default export of a file under `app/islands/`, or an island of another library (`#app/islands/<library>/<name>`). */
  readonly component = input.required<Type<unknown> | IslandComponent>()
  readonly props = input<Record<string, unknown>>()
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  readonly on = input<IslandOn>()
  readonly fallback = input<TemplateRef<unknown>>()
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  readonly persist = input<string>()
  /** With `persist`, a swap keeps the island's old props. */
  readonly persistProps = input(false, { transform: booleanAttribute })
  private readonly app = inject(HAMUR_APP, { optional: true })
  private readonly id = injectId()
  private readonly tasks = inject(PendingTasks)
  private readonly fail = inject(HAMUR_FAIL, { optional: true })
  private readonly server = onServer()
  private readonly element = inject(HAMUR_ISLAND_ELEMENT)

  constructor() {
    super()
    if (!this.app) throw new DiagnosticError(HAMUR_E4610, { name: "Island" })
  }

  ngOnChanges(): void {
    if (!this.server) this.writeForeign()
  }

  ngOnInit(): void {
    if (!this.server) return
    const island = renderIsland(this.app!, this.id, this.component(), this.props() ?? {}, this.on(), undefined, {
      persist: this.persist(),
      persistProps: this.persistProps(),
    })
    const element: Element =
      this.host.localName === this.element ? this.host : this.renderer.createElement(this.element)
    if (element !== this.host) this.renderer.appendChild(this.host, element)
    for (const [name, value] of Object.entries(island.attributes)) this.renderer.setAttribute(element, name, value)
    if (!island.html) {
      const fallback = this.fallback()
      if (fallback) this.append(fallback, element)
      return
    }
    const done = this.tasks.add()
    island.html
      .then((html) => this.renderer.setProperty(element, "innerHTML", html))
      .catch((error: unknown) => this.fail?.(error))
      .finally(done)
  }

  /** In the browser, writes a foreign island's attributes on its element, made below the host when the server did not write it. */
  private writeForeign(): void {
    const component = this.component()
    if (!isIslandReference(component)) return
    const found = this.host.localName === this.element ? this.host : this.host.querySelector(this.element)
    const element: Element = found ?? this.renderer.createElement(this.element)
    const attributes = islandAttributes(component, this.props() ?? {}, this.on(), {
      persist: this.persist(),
      persistProps: this.persistProps(),
    })
    for (const [name, value] of Object.entries(attributes))
      if (element.getAttribute(name) !== value) this.renderer.setAttribute(element, name, value)
    if (!found) this.renderer.appendChild(this.host, element)
    connectIslands(this.app!)
  }
}
