import { useApp } from "@hamur/adapter-html"
import { getPost } from "#server"

export default function Functions(): string {
  if (typeof document !== "undefined") {
    const listener = new AbortController()
    useApp().hooks.hookOnce("page:start", () => listener.abort())
    document.addEventListener(
      "click",
      async (event) => {
        if (!(event.target as Element).closest("[data-call]")) return
        const output = document.querySelector("[data-title]")
        if (output) output.textContent = (await getPost("hello")).title
      },
      { signal: listener.signal },
    )
  }
  return `<main>
  <h1>Functions</h1>
  <button type="button" data-call>Call getPost</button>
  <p>Title: <span data-title>none</span></p>
</main>`
}
