import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"
import { currentState, keepDocument, keepingDocuments, paintCount, repaintAfter, repaintWithData } from "./context.ts"
import { renderAgainAfter } from "./island-html.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.ts"

type Components = NonNullable<MarkdownTreeProps["components"]>

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>` and called with the node's props, `children` and a string argument per named slot. `false` renders with no component. */
  components?: Components | false
}

const files = /* @__PURE__ */ keepingDocuments(/* @__PURE__ */ documentFiles(list))
const isServer = typeof document === "undefined"

/** Renders the Markdown AST as an HTML string with the component files its names have. While they load, the server renders again and the browser writes the document the page showed there, `""` without one, and paints again. */
export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): string {
  const state = currentState()
  const { components, loading } = documentComponents(state?.app, value, files, given)
  if (loading && isServer) {
    renderAgainAfter(loading)
    return ""
  }
  if (loading) {
    const paint = paintCount()
    repaintAfter(loading, state?.app, () => repaintWithData(paint))
  }
  const shown = isServer ? { value, components } : keepDocument(state?.id, loading ? undefined : { value, components })
  return shown ? MarkdownTree({ ...shown, raw }) : ""
}
