import { Injector } from '@angular/core'
import type { EmbeddedViewRef, Provider, TemplateRef, ViewContainerRef } from '@angular/core'
import type { JsonTreeViewNode } from '@hamur/ui-core'

/** What a row template receives: `let-node` or `let-node="node"`. */
export interface JsonTreeViewTemplateContext {
  $implicit: JsonTreeViewNode
  node: JsonTreeViewNode
}

/**
 * The rows of a list of nodes, rendered from the app's template into a view container. A node
 * keeps its view while its id is in the list, so a new value of the same shape updates the rows
 * instead of mounting them again. The container is Angular's, so the rows the server rendered are
 * the ones hydration claims.
 */
export class NodeViews {
  private entries = new Map<string, EmbeddedViewRef<JsonTreeViewTemplateContext>>()
  private template: TemplateRef<JsonTreeViewTemplateContext> | null = null

  constructor(private readonly container: () => ViewContainerRef | null) {}

  sync(
    template: TemplateRef<JsonTreeViewTemplateContext> | null,
    nodes: readonly JsonTreeViewNode[],
    providers: Provider[] = [],
  ) {
    const container = this.container()
    if (!container) {
      this.clear()
      return
    }
    if (template !== this.template) {
      this.clear()
      this.template = template
    }
    if (!template) {
      return
    }
    const wanted = new Set(nodes.map((node) => node.id))
    for (const [id, view] of this.entries) {
      if (!wanted.has(id)) {
        view.destroy()
        this.entries.delete(id)
      }
    }
    const injector = providers.length > 0 ? Injector.create({ providers }) : undefined
    const pending: Array<EmbeddedViewRef<JsonTreeViewTemplateContext>> = []
    nodes.forEach((node, index) => {
      let view = this.entries.get(node.id)
      if (!view) {
        view = container.createEmbeddedView(template, { $implicit: node, node }, { index, injector })
        this.entries.set(node.id, view)
        pending.push(view)
        return
      }
      if (container.indexOf(view) !== index) {
        container.move(view, index)
      }
      if (view.context.$implicit !== node) {
        view.context.$implicit = node
        view.context.node = node
        pending.push(view)
      }
    })
    for (const view of pending) {
      if (!view.destroyed) {
        view.detectChanges()
      }
    }
  }

  clear() {
    for (const view of this.entries.values()) {
      view.destroy()
    }
    this.entries.clear()
  }
}

export function sameNodes(a: readonly JsonTreeViewNode[], b: readonly JsonTreeViewNode[]) {
  return a.length === b.length && a.every((node, index) => node === b[index])
}

/** `replaceChildren` for the server's DOM, which lacks it. */
export function replaceContent(parent: Node, children: readonly Node[]) {
  while (parent.firstChild) {
    parent.removeChild(parent.firstChild)
  }
  for (const child of children) {
    parent.appendChild(child)
  }
}
