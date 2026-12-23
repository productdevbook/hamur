import { useContext } from "preact/hooks"
import type { RenderEntry } from "hamur/adapter"
import { requireApp } from "hamur/adapter"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { MarkdownPageContext } from "../contexts.ts"

export function useMarkdownPage(): RenderEntry["markdownPage"] {
  const page = useContext(MarkdownPageContext)
  if (page === null) requireApp("useMarkdownPage", HAMUR_E4401)
  return page
}
