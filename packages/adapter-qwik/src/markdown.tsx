import type { JSXOutput } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"
import { waitForDocument } from "./document-waits.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.tsx"
import { useApp } from "./request.tsx"

type Components = NonNullable<MarkdownTreeProps["components"]>

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`, and prose components by `Prose<Tag>` name; each gets the node's props as written, its content as children and each named slot as a child with `q:slot="<name>"`. `false` renders with no component. */
  components?: Components | false
}

const files = /* @__PURE__ */ documentFiles(list)

/**
 * Renders the Markdown AST with the component files its names have, loaded before it renders: the component that calls it waits for them.
 * Call it in a `component$`: it is a plain function, since a function in `components` or `raw` cannot be a prop Qwik serializes.
 */
export function MarkdownRenderer({ value, components: given, raw }: MarkdownRendererProps): JSXOutput {
  const app = useApp()
  const { components, loading } = documentComponents(app, value, files, given)
  if (loading) {
    if (isServer) waitForDocument(app, loading)
    throw loading
  }
  return MarkdownTree({ value, components, raw })
}
