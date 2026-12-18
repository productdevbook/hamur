import { describe, expect, test } from "bun:test"
import { createHead, sanitizeHead } from "./head.ts"
import type { SiteConfig } from "../shared/site.ts"

const site: SiteConfig = {
  url: "https://example.com",
  name: "Example",
  description: "Notes",
  env: "production",
  indexable: true,
  canonicalQuery: [],
  headDefaults: true,
  tenant: "base",
}
const titleOf = (html: string[]) => html.find((line) => line.startsWith("<title>"))

describe("templateParams", () => {
  test("a separator and a site name fill the template", () => {
    const head = createHead()
    head.push({
      templateParams: { site: { name: "Hamur" }, separator: "·" },
      titleTemplate: "%s %separator %site.name",
      title: "About",
    })
    expect(titleOf(head.render().head)).toBe("<title>About · Hamur</title>")
  })

  test("with no title the template renders the rest, separators at the ends trimmed", () => {
    const head = createHead()
    head.push({ templateParams: { site: { name: "Hamur" } }, titleTemplate: "%s %separator %site.name" })
    expect(titleOf(head.render().head)).toBe("<title>Hamur</title>")
  })

  test("a template with no param and no title still renders no title", () => {
    const head = createHead()
    head.push({ titleTemplate: "%s | Site" })
    expect(titleOf(head.render().head)).toBeUndefined()
  })

  test("%separator defaults to | and a doubled one collapses", () => {
    const head = createHead()
    head.push({ title: "A", titleTemplate: "%s %separator %separator B" })
    expect(titleOf(head.render().head)).toBe("<title>A | B</title>")
  })

  test("an unknown param, an object without .sub and %s stay as written", () => {
    const head = createHead()
    head.push({ templateParams: { obj: { a: "1" } }, title: "T", titleTemplate: "%s %x %obj %obj.b %obj.a" })
    expect(titleOf(head.render().head)).toBe("<title>T %x %obj %obj.b 1</title>")
  })

  test("site.name, site.url and site.description default to the site config; templateParams.site overrides per key", () => {
    const head = createHead({ site })
    head.push({ templateParams: { site: { name: "Mine" } }, title: "%site.name %site.url %site.description" })
    expect(titleOf(head.render().head)).toBe("<title>Mine https://example.com Notes</title>")
  })

  test("entries merge per key and sub-key, the later winning", () => {
    const head = createHead()
    head.push({ templateParams: { site: { name: "A", url: "u" }, x: "1" } })
    head.push({ templateParams: { site: { name: "B" } }, title: "%site.name %site.url %x" })
    expect(titleOf(head.render().head)).toBe("<title>B u 1</title>")
  })

  test("meta content gets the params", () => {
    const head = createHead()
    head.push({
      templateParams: { site: { name: "Hamur" } },
      meta: [
        { property: "og:description", content: "Read on %site.name" },
        { name: "x", content: "%s stays" },
      ],
    })
    expect(head.render().head).toEqual([
      '<meta property="og:description" content="Read on Hamur" data-hamur-head>',
      '<meta name="x" content="%s stays" data-hamur-head>',
    ])
  })

  test("the site default template uses the params and renders the name alone without a title", () => {
    const head = createHead({ site })
    head.push({ titleTemplate: "%s %separator %site.name" })
    expect(titleOf(head.render().head)).toBe("<title>Example</title>")
    head.push({ title: "Home", templateParams: { separator: "-" } })
    expect(titleOf(head.render().head)).toBe("<title>Home - Example</title>")
  })

  test("a fixed head with params is not served from the render cache across sites", async () => {
    const { fixedHead } = await import("./head.ts")
    const input = fixedHead({ title: "%site.name" })
    const a = createHead({ site })
    a.push(input)
    const b = createHead({ site: { ...site, name: "Other" } })
    b.push(input)
    expect(titleOf(a.render().head)).toBe("<title>Example</title>")
    expect(titleOf(b.render().head)).toBe("<title>Other</title>")
  })

  test("sanitizeHead drops templateParams", () => {
    expect(sanitizeHead({ templateParams: { separator: "·" } }).templateParams).toBeUndefined()
  })
})
