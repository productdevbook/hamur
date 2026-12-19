import { createElement, use, useContext, useDeferredValue, type ComponentType, type ReactNode } from "react"
import { documentComponents, documentFiles } from "hamur/adapter"
import list from "#hamur/markdown-components"
import { AppContextContext, LazyPartContext } from "./context.ts"
import { waitInLazyPart } from "./lazy-hydration.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.ts"

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props as written, `children` and a prop per named slot. `false` renders with no component. */
  components?: Record<string, ComponentType<any>> | false
}

const files = /* @__PURE__ */ documentFiles(list)

/** Renders the Markdown AST with the component files its names have, loaded before it renders; a new `value` keeps the document on screen until its files are loaded. */
export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): ReactNode {
  const app = useContext(AppContextContext) ?? undefined
  const inLazyPart = useContext(LazyPartContext)
  const previous = useDeferredValue(value)
  let shown = value
  let { components, loading } = documentComponents(app, shown, files, given)
  if (loading && previous !== value) {
    shown = previous
    ;({ components, loading } = documentComponents(app, shown, files, given))
  }
  if (loading) {
    if (inLazyPart && app) waitInLazyPart(app.asyncData, loading)
    use(loading)
  }
  return createElement(MarkdownTree, { value: shown, components, raw })
}
