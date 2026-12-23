import { createComponent, createMemo, createSignal, NotReadyError, untrack, useContext, type Component } from "solid-js"
import { isServer, type JSX } from "@solidjs/web"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"
import { AppContext } from "./contexts.ts"
import { renderAgainAfter } from "./island-html.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.ts"

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props as written, `children` and a prop per named slot. `false` renders with no component. */
  components?: Record<string, Component<any>> | false
}

const files = /* @__PURE__ */ documentFiles(list)

/** Renders the Markdown AST with the component files its names have, loaded before it renders; a new `value` keeps the document on screen until its files are loaded. */
export function MarkdownRenderer(props: MarkdownRendererProps): JSX.Element {
  const state = useContext(AppContext)
  const app = state ? untrack(state).app : undefined
  const [loads, setLoads] = createSignal(0)
  const shown = createMemo<Pick<MarkdownTreeProps, "value" | "components"> | undefined>((before) => {
    loads()
    const { value } = props
    const { components, loading } = documentComponents(app, value, files, props.components)
    if (!loading) return { value, components }
    if (isServer) {
      // The stream runs the memo again; a file that failed throws its error then.
      if (!renderAgainAfter(loading)) throw new NotReadyError(loading.catch(() => {}))
    } else void loading.then(() => setLoads((count) => count + 1))
    return before
  })
  return createMemo(() => {
    const document = shown()
    return document && createComponent(MarkdownTree, { ...document, raw: props.raw })
  }) as unknown as JSX.Element
}
