import type { AppContext } from "hamur/app"
import type { MdRoot } from "hamur/markdown"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"

type Component = (props: Record<string, unknown>) => string

const files = /* @__PURE__ */ documentFiles(list)

/** The components to render `document` with, or `undefined` while their files load. */
export function componentsOf(
  app: AppContext,
  document: MdRoot,
  repaint: () => void,
): Record<string, Component> | undefined {
  const { components, loading } = documentComponents<Component>(app, document, files, undefined)
  if (!loading) return components
  // On the server `renderInPasses` renders again.
  if (typeof window !== "undefined") void loading.then(repaint)
  return undefined
}
