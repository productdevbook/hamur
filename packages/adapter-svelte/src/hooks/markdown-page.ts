import { markdownPageOf } from "hamur/app"
import type { RenderEntry } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

export function useMarkdownPage(): { readonly value: RenderEntry["markdownPage"] } {
  const read = useAppState("useMarkdownPage")
  return {
    get value() {
      return markdownPageOf(read())
    },
  }
}
