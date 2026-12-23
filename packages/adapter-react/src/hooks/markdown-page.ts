import { useContext } from "react"
import type { RenderEntry } from "hamur/adapter"
import { requireApp } from "hamur/adapter"
import { HAMUR_E4001 } from "../diagnostics/HAMUR_E4001.ts"
import { MarkdownPageContext } from "../contexts.ts"

export function useMarkdownPage(): RenderEntry["markdownPage"] {
  const page = useContext(MarkdownPageContext)
  if (page === null) requireApp("useMarkdownPage", HAMUR_E4001)
  return page
}
