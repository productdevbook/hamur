import { Component, PendingTasks, inject, signal, type Type } from "@angular/core"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"
import { MarkdownTree, type MarkdownTreeProps, type ShownDocument } from "./markdown-tree.ts"

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props, its default slot and a slot per named slot. `false` renders with no component. */
  components?: Record<string, Type<unknown>> | false
}

const files = /* @__PURE__ */ documentFiles(list)

/**
 * Renders the Markdown AST as `MarkdownTree` does, with the component files its names have, loaded before it renders: they hold the
 * server render and the navigation as a page's data does, and a new `value` keeps the document on screen until its files are loaded.
 */
@Component({ selector: "hamur-markdown", template: "", host: { ngSkipHydration: "true" } })
export class MarkdownRenderer extends MarkdownTree {
  private readonly tasks = inject(PendingTasks)
  private readonly loads = signal(0)
  private waiting: Promise<void> | undefined
  private failed: { error: unknown } | undefined

  protected override shown(): ShownDocument | undefined {
    this.loads()
    if (this.failed) throw this.failed.error
    const value = this.value()
    const { components, loading } = documentComponents<Type<unknown>>(this.app, value, files, this.components())
    if (!loading) return { value, components }
    if (loading !== this.waiting) {
      this.waiting = loading
      const release = this.tasks.add()
      void loading
        .catch((error: unknown) => void (this.failed = { error }))
        .then(() => {
          this.loads.update((count) => count + 1)
          // The task ends after the effect ran, so the document is there by the time the app is stable.
          setTimeout(release)
        })
    }
    return undefined
  }
}
