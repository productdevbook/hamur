import { expect, test } from "bun:test"
import { defineOgTemplate, escapeHtml, html, OgHtml } from "./template.ts"
import Default from "./templates/Default.ts"

test("defineOgTemplate refuses what is no function with HAMUR_E6122", () => {
  expect(() => defineOgTemplate("x" as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6122" }))
})

test("html escapes every interpolation", () => {
  const evil = `"><script>alert(1)</script><img src="http://169.254.169.254/">`
  const out = html`<h1 title="${evil}">${evil}</h1>`
  expect(out).toBeInstanceOf(OgHtml)
  expect(String(out)).toBe(`<h1 title="${escapeHtml(evil)}">${escapeHtml(evil)}</h1>`)
  expect(String(out)).not.toContain("<script>")
  expect(String(out)).not.toContain("<img")
})

test("html keeps nested html as written, joins arrays and writes nothing for null, undefined and false", () => {
  const items = ["a<b", "c"].map((item) => html`<li>${item}</li>`)
  expect(String(html`<ul>${items}</ul>${null}${undefined}${false}${0}`)).toBe("<ul><li>a&lt;b</li><li>c</li></ul>0")
  expect(String(html`${["<x>", html`<y>`]}`)).toBe("&lt;x&gt;<y>")
})

test("the Default template escapes its props and the site name", () => {
  const out = String(Default({ title: "<b>T</b>", description: "a & b" }, { site: { name: "<i>Acme</i>" } }))
  expect(out).toContain("&lt;b&gt;T&lt;/b&gt;")
  expect(out).toContain("a &amp; b")
  expect(out).toContain("&lt;i&gt;Acme&lt;/i&gt;")
  expect(out).not.toMatch(/<(b|i)>/)
  expect(String(Default({}, { site: { name: "Acme", description: "Site" } }))).toMatch(/>Acme<\/h1>[\s\S]*>Site<\/p>/)
})
