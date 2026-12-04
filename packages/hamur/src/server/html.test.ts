import { expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { toResponse } from "./handler.ts"
import { html, unsafeHTML } from "./html.ts"

test("interpolations are escaped, arrays joined, empty values render nothing", () => {
  const name = `<b a="1">&'`
  expect(String(html`<p>${name}</p>`)).toBe("<p>&lt;b a=&quot;1&quot;&gt;&amp;&#39;</p>")
  expect(String(html`<ul>${["a", "<b>"].map((item) => html`<li>${item}</li>`)}</ul>`)).toBe(
    "<ul><li>a</li><li>&lt;b&gt;</li></ul>",
  )
  expect(String(html`${["<", ">"]}`)).toBe("&lt;&gt;")
  expect(String(html`[${null}${undefined}${false}${0}]`)).toBe("[0]")
})

test("a nested html value and an unsafeHTML value are not escaped again", () => {
  const inner = html`<i>${"<x>"}</i>`
  expect(String(html`<p>${inner}</p>`)).toBe("<p><i>&lt;x&gt;</i></p>")
  expect(String(html`<p>${unsafeHTML("<b>bold</b>")}</p>`)).toBe("<p><b>bold</b></p>")
})

test("returning one answers text/html", async () => {
  const response = toResponse(html`<p>${"<hi>"}</p>`, createEvent(new Request("http://localhost/")))
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
  expect(await response.text()).toBe("<p>&lt;hi&gt;</p>")
})
