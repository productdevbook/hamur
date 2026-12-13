import { Component, PendingTasks, effect, inject, input, type OnInit, type TemplateRef } from "@angular/core"
import { DiagnosticError, renderServerIsland, serverIslandProps } from "hamur/adapter"
import { HAMUR_E4610 } from "hamur/diagnostics/adapter-angular/HAMUR_E4610"
import { injectId } from "./client-parts.ts"
import { HAMUR_APP, HAMUR_FAIL, onServer } from "./context.ts"
import { HostWriter } from "./island.ts"

/**
 * A component rendered on the server in its own request; the page holds `fallback`, the core swaps the answer in, and Angular
 * never renders or hydrates it. While hydrating, the server's element keeps its attributes and nodes.
 */
@Component({ selector: "hamur-server-island", template: "" })
export class ServerIsland extends HostWriter implements OnInit {
  /** The name of a component under `app/server-islands/`. */
  readonly name = input.required<string>()
  readonly props = input<Record<string, unknown>>()
  /** Rendered with the page; replaced by the island's HTML once the browser has it. */
  readonly fallback = input<TemplateRef<unknown>>()
  private readonly app = inject(HAMUR_APP, { optional: true })
  private readonly id = injectId()
  private readonly tasks = inject(PendingTasks)
  private readonly fail = inject(HAMUR_FAIL, { optional: true })
  private readonly server = onServer()
  private readonly kept: boolean

  constructor() {
    super()
    if (!this.app) throw new DiagnosticError(HAMUR_E4610, { name: "ServerIsland" })
    this.kept = !this.server && this.app.asyncData.hydrating
    if (this.server || this.kept) return
    effect(() => {
      const name = this.name()
      const props = this.props()
      this.renderer.setAttribute(this.host, "name", name)
      if (props && Object.keys(props).length)
        this.renderer.setAttribute(this.host, "props", serverIslandProps(name, props))
      else this.renderer.removeAttribute(this.host, "props")
    })
  }

  ngOnInit(): void {
    if (this.kept) return
    const fallback = this.fallback()
    if (fallback) this.append(fallback)
    if (!this.server) return
    const { attributes } = renderServerIsland(this.app!, this.id, this.name(), this.props())
    const done = this.tasks.add()
    attributes
      .then((written) => {
        for (const [name, value] of Object.entries(written)) this.renderer.setAttribute(this.host, name, value)
      })
      .catch((error: unknown) => this.fail?.(error))
      .finally(done)
  }
}
