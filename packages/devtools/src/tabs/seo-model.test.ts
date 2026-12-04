import { expect, test } from "bun:test"
import { metaValue, seoReport, type HeadEntry } from "./seo-model.ts"

const meta = (key: string, content: string, by = "property"): HeadEntry => ({
  tag: "meta",
  attrs: { [by]: key, content },
})
const PAGE = "http://localhost:3000/blog/hello"

const full: HeadEntry[] = [
  { tag: "title", attrs: {}, text: "Hello, world" },
  meta("description", "A post.", "name"),
  meta("og:image", "/cover.png"),
  meta("og:title", "Hello on OG"),
  meta("twitter:card", "summary_large_image", "name"),
  { tag: "link", attrs: { rel: "canonical", href: "https://example.test/blog/hello" } },
]

test("a page without og:image shows it as missing, in the checks and on every card", () => {
  const report = seoReport(
    full.filter((entry) => entry.attrs.property !== "og:image"),
    "en",
    PAGE,
  )
  expect(report.missing).toEqual(["og:image"])
  expect(report.checks.find((check) => check.name === "og:image")).toEqual({
    name: "og:image",
    value: undefined,
    required: true,
  })
  for (const card of Object.values(report.cards)) expect(card.image).toBeUndefined()
})

test("title, description, canonical and lang are missing when empty", () => {
  const report = seoReport([{ tag: "title", attrs: {}, text: "  " }, meta("description", " ", "name")], "", PAGE)
  expect(report.missing).toEqual(["title", "description", "og:image", "canonical", "lang"])
})

test("a complete head has nothing missing and each network reads its own tags first", () => {
  const report = seoReport(full, "en", PAGE)
  expect(report.missing).toEqual([])
  expect(report.cards.x).toMatchObject({
    title: "Hello on OG",
    description: "A post.",
    image: "http://localhost:3000/cover.png",
    domain: "example.test",
    layout: "large",
  })
  expect(report.cards.facebook.domain).toBe("EXAMPLE.TEST")
  expect(report.cards.linkedin.description).toBeUndefined()
  expect(report.cards.slack).toMatchObject({ siteName: "example.test", layout: "small" })
  const twitter = seoReport(
    [
      ...full.filter((entry) => entry.attrs.name !== "twitter:card"),
      meta("twitter:title", "Hello on X", "name"),
      meta("twitter:card", "summary", "name"),
    ],
    "en",
    PAGE,
  )
  expect(twitter.cards.x).toMatchObject({ title: "Hello on X", layout: "small" })
})

test("metaValue matches property or name and skips an empty content", () => {
  const head = [meta("description", "", "name"), meta("description", "second", "name")]
  expect(metaValue(head, "description")).toBe("second")
  expect(metaValue(head, "og:image")).toBeUndefined()
})
