import { Injector } from '@angular/core'
import type { ApplicationRef, EmbeddedViewRef, Provider, TemplateRef } from '@angular/core'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import { markAdded } from '../internals/ssr'

/** What a row template receives: `let-node` or `let-node="node"`. */
export interface JsonTreeViewTemplateContext {
  $implicit: JsonTreeViewNode
  node: JsonTreeViewNode
}

interface Entry {
  view: EmbeddedViewRef<JsonTreeViewTemplateContext>
}

/**
 * The rows of a list of nodes, rendered from the app's template into `parent`, before `anchor()`
 * (the end of `parent` without one). A node keeps its view while its id is in the list, so a new
 * value of the same shape updates the rows instead of mounting them again.
 */
export class NodeViews {
  private entries = new Map<string, Entry>()
  private template: TemplateRef<JsonTreeViewTemplateContext> | null = null

  constructor(
    private readonly appRef: ApplicationRef,
    private readonly parent: HTMLElement,
    private readonly anchor: () => Node | null,
  ) {}

  sync(
    template: TemplateRef<JsonTreeViewTemplateContext> | null,
    nodes: readonly JsonTreeViewNode[],
    providers: Provider[] = [],
  ) {
    if (template !== this.template) {
      this.clear()
      this.template = template
    }
    if (!template) {
      return
    }
    const wanted = new Set(nodes.map((node) => node.id))
    for (const [id, entry] of this.entries) {
      if (!wanted.has(id)) {
        this.destroy(entry)
        this.entries.delete(id)
      }
    }
    const injector = providers.length > 0 ? Injector.create({ providers }) : undefined
    const pending: Array<EmbeddedViewRef<JsonTreeViewTemplateContext>> = []
    for (const node of nodes) {
      let entry = this.entries.get(node.id)
      if (!entry) {
        const view = template.createEmbeddedView({ $implicit: node, node }, injector)
        this.appRef.attachView(view)
        for (const root of view.rootNodes as Node[]) {
          markAdded(root)
        }
        entry = { view }
        this.entries.set(node.id, entry)
        pending.push(view)
      } else if (entry.view.context.$implicit !== node) {
        entry.view.context.$implicit = node
        entry.view.context.node = node
        pending.push(entry.view)
      }
    }
    let reference = this.anchor()
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
      const roots = this.entries.get(nodes[index].id)!.view.rootNodes as Node[]
      for (let position = roots.length - 1; position >= 0; position -= 1) {
        const root = roots[position]
        if (root.parentNode !== this.parent || root.nextSibling !== reference) {
          this.parent.insertBefore(root, reference)
        }
        reference = root
      }
    }
    for (const view of pending) {
      if (!view.destroyed) {
        view.detectChanges()
      }
    }
  }

  clear() {
    for (const entry of this.entries.values()) {
      this.destroy(entry)
    }
    this.entries.clear()
  }

  private destroy(entry: Entry) {
    const roots = [...(entry.view.rootNodes as Node[])]
    entry.view.destroy()
    for (const root of roots) {
      root.parentNode?.removeChild(root)
    }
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
