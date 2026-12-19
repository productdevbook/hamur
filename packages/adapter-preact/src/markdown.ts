import { createElement, type ComponentType, type VNode } from "preact"
import { useContext, useEffect, useRef, useState } from "preact/hooks"
import { documentComponents, documentFiles } from "hamur/adapter"
import list from "#hamur/markdown-components"
import { AppContextContext } from "./context.ts"
import { renderAgainAfter } from "./island-html.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.ts"

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props as written, `children` and a prop per named slot. `false` renders with no component. */
  components?: Record<string, ComponentType<any>> | false
}

const files = /* @__PURE__ */ documentFiles(list)

/** Renders the Markdown AST with the component files its names have, loaded before it renders; a new `value` keeps the document on screen until its files are loaded. */
export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): VNode | null {
  const app = useContext(AppContextContext) ?? undefined
  const shown = useRef<Pick<MarkdownTreeProps, "value" | "components">>()
  const [, repaint] = useState(0)
  const { components, loading } = documentComponents(app, value, files, given)
  useEffect(() => {
    if (!loading) return
    let mounted = true
    void loading.then(() => mounted && repaint((count) => count + 1))
    return () => void (mounted = false)
  }, [loading])
  if (loading) renderAgainAfter(loading)
  else shown.current = { value, components }
  return shown.current ? createElement(MarkdownTree, { ...shown.current, raw }) : null
}
