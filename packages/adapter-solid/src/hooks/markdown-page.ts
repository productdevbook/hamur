import type { Accessor } from "solid-js"
import { createMemo } from "solid-js"
import { markdownPageOf } from "hamur/app"
import type { RenderEntry } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

export function useMarkdownPage(): Accessor<RenderEntry["markdownPage"]> {
  const state = useAppState("useMarkdownPage")
  return createMemo(() => markdownPageOf(state()))
}
