import { expect, test } from "bun:test"
import { escapeHtml, escapeInlineScript, jsonForScript } from "./escape.ts"

test("jsonForScript escapes <, U+2028 and U+2029 and still parses back", () => {
  const value = { text: "</script><script>alert(1)</script>", line: "a\u2028b\u2029c", lt: "<!--" }
  const out = jsonForScript(value)
  expect(out).not.toContain("<")
  expect(out).not.toContain("\u2028")
  expect(out).not.toContain("\u2029")
  expect(out).toContain("\\u003c/script>")
  expect(out).toContain("\\u2028")
  expect(out).toContain("\\u2029")
  expect(JSON.parse(out)).toEqual(value)
})

test("escapeHtml escapes the five markup characters", () => {
  expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
    "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;",
  )
})

test("escapeInlineScript breaks </script in any case", () => {
  expect(escapeInlineScript("a</script>b</SCRIPT >")).toBe("a<\\/script>b<\\/SCRIPT >")
})

test("escapeHtml throws for a value that is not a string", () => {
  for (const value of [null, undefined, 2026]) expect(() => escapeHtml(value as unknown as string)).toThrow(TypeError)
})
