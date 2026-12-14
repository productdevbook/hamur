import { diagnostic } from "../shared/diagnostic-link.ts"
import { expect, test } from "bun:test"
import { rewriteHTML } from "./rewrite-html.ts"

const page = () =>
  new Response(`<a href="/x">x</a><p>text</p>`, { headers: { "content-type": "text/html; charset=utf-8" } })

test("an element handler changes the streamed body and the headers stay", async () => {
  const response = rewriteHTML(page(), { a: { element: (element) => void element.setAttribute("rel", "noopener") } })
  expect(await response.text()).toBe(`<a href="/x" rel="noopener">x</a><p>text</p>`)
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
})

test("a text handler and several selectors run together", async () => {
  const response = rewriteHTML(page(), {
    a: { element: (element) => void element.setAttribute("data-a", "1") },
    p: { text: (text) => void (text.text === "text" && text.replace("changed")) },
  })
  expect(await response.text()).toBe(`<a href="/x" data-a="1">x</a><p>changed</p>`)
})

test("without a global HTMLRewriter it throws", () => {
  const saved = (globalThis as { HTMLRewriter?: unknown }).HTMLRewriter
  ;(globalThis as { HTMLRewriter?: unknown }).HTMLRewriter = undefined
  try {
    expect(() => rewriteHTML(page(), {})).toThrow(
      diagnostic(
        "HAMUR_E2445",
        "rewriteHTML needs HTMLRewriter, which this runtime does not have (bun or cloudflare preset)",
      ),
    )
  } finally {
    ;(globalThis as { HTMLRewriter?: unknown }).HTMLRewriter = saved
  }
})
