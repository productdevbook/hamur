import { useStore, useTask$ } from "@qwik.dev/core"
import type { RenderEntry } from "hamur/adapter"
import { appOf } from "./routing.tsx"

export type MarkdownPage = NonNullable<RenderEntry["markdownPage"]>

/** The `markdownPage` of the Markdown or MDX page on screen, a read-only store whose `value` is `undefined` on any other page; it follows client navigations. */
export function useMarkdownPage(): Readonly<{ value: MarkdownPage | undefined }> {
  const app = appOf("useMarkdownPage")
  const page = useStore<{ value: MarkdownPage | undefined }>({ value: app.tree.at(-1)?.markdownPage })
  useTask$(({ track }) => {
    page.value = track(() => app.tree.at(-1)?.markdownPage)
  })
  return page
}
