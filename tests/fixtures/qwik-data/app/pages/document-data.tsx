import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"
import { MarkdownRenderer } from "@hamur/adapter-qwik/markdown"
import type { MdRoot } from "hamur/markdown"
import "./document.css"

export default component$(() => {
  const document = useAsyncData(
    "document",
    $(async (): Promise<MdRoot> => {
      await new Promise((done) => setTimeout(done, 20))
      return ["root", {}, ["loaded", {}, "Loaded text"]]
    }),
  )
  return <main class="document">{document.data && MarkdownRenderer({ value: document.data })}</main>
})
