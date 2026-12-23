import type { ComputedRef } from "vue"
import { inject } from "vue"
import type { RenderEntry } from "hamur/adapter"
import { requireApp } from "hamur/adapter"
import { MarkdownPageKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useMarkdownPage(): ComputedRef<RenderEntry["markdownPage"]> {
  const page = inject(MarkdownPageKey, null)
  if (!page) requireApp("useMarkdownPage", HAMUR_E4104)
  return page
}
