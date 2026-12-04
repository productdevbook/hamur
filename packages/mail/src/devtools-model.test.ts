import { describe, expect, test } from "bun:test"
import { emlFileName, framedDocument, MAIL_CSP, parseProps } from "./devtools-model.ts"

describe("framedDocument", () => {
  test("starts with the policy, whatever the mail holds before its own markup", () => {
    const html = framedDocument("<!-- <head> --><script>alert(1)</script><p>Hi</p>")
    expect(
      html.startsWith(`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${MAIL_CSP}">`),
    ).toBe(true)
    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<!-- <head>"))
  })
})

describe("parseProps", () => {
  test("an empty box is no props", () => expect(parseProps("  ")).toEqual({ props: {} }))
  test("an object", () => expect(parseProps('{"name":"Ada"}')).toEqual({ props: { name: "Ada" } }))
  test("not JSON", () => expect(parseProps("{")).toHaveProperty("error"))
  test("not an object", () => {
    expect(parseProps("[1]")).toEqual({ error: "Props must be a JSON object" })
    expect(parseProps("null")).toEqual({ error: "Props must be a JSON object" })
  })
})

describe("emlFileName", () => {
  test("keeps a name safe for a download", () =>
    expect(emlFileName("2026-12-03T10:00:00.000Z-1a2b@x.dev")).toBe("2026-12-03T10_00_00.000Z-1a2b@x.dev.eml"))
})
