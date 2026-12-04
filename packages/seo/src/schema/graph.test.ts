import { expect, test } from "bun:test"
import { buildGraph } from "./graph.ts"
import { defineBook } from "./helpers.ts"

const base = { siteURL: "https://example.com", baseURL: "/", pageURL: "https://example.com/blog/a", name: "Example" }
const graph = (nodes: Array<Record<string, unknown>> = [], extra: Record<string, unknown> = {}) =>
  buildGraph({ ...base, ...extra, nodes: nodes as never })["@graph"] as Array<Record<string, any>>
const byId = (list: Array<Record<string, any>>, id: string) => list.find((node) => node["@id"] === id)!

test("a page without calls holds the website and the web page", () => {
  const result = buildGraph({ ...base, nodes: [] })
  expect(result["@context"]).toBe("https://schema.org")
  expect(result["@graph"]).toEqual([
    { "@id": "https://example.com/#website", "@type": "WebSite", url: "https://example.com/", name: "Example" },
    {
      "@id": "https://example.com/blog/a#webpage",
      "@type": "WebPage",
      url: "https://example.com/blog/a",
      isPartOf: { "@id": "https://example.com/#website" },
    },
  ])
})

test("an Article without an @id takes #article, points at the web page and, with an identity, at the publisher", () => {
  const list = graph([{ "@type": "Article", headline: "A" }], { identity: { "@type": "Organization", name: "Acme" } })
  expect(list.map((node) => node["@id"])).toEqual([
    "https://example.com/#website",
    "https://example.com/#identity",
    "https://example.com/blog/a#webpage",
    "https://example.com/blog/a#article",
  ])
  expect(byId(list, "https://example.com/blog/a#article")).toMatchObject({
    headline: "A",
    mainEntityOfPage: { "@id": "https://example.com/blog/a#webpage" },
    publisher: { "@id": "https://example.com/#identity" },
  })
  expect(byId(list, "https://example.com/#website").publisher).toEqual({ "@id": "https://example.com/#identity" })
})

test("without an identity no publisher is written", () => {
  expect(
    byId(graph([{ "@type": "Article", headline: "A" }]), "https://example.com/blog/a#article").publisher,
  ).toBeUndefined()
})

test("a second node of one type takes -2, a WebPage subtype replaces the type of the web page", () => {
  const list = graph([
    { "@type": "Product", name: "a" },
    { "@type": "Product", name: "b" },
    { "@type": "FAQPage", name: "f" },
  ])
  expect(list.map((node) => node["@id"])).toContain("https://example.com/blog/a#product-2")
  const page = byId(list, "https://example.com/blog/a#webpage")
  expect(page).toMatchObject({ "@type": "FAQPage", name: "f", url: "https://example.com/blog/a" })
})

test("nodes with one @id merge, the later call winning each key whole", () => {
  const list = graph([
    {
      "@type": "Article",
      "@id": "https://example.com/blog/a#article",
      headline: "A",
      author: { "@type": "Person", name: "Ada" },
    },
    {
      "@type": "Article",
      "@id": "https://example.com/blog/a#article",
      headline: "B",
      author: { "@type": "Person", name: "Bob" },
    },
  ])
  const article = byId(list, "https://example.com/blog/a#article")
  expect(list.filter((node) => node["@type"] === "Article")).toHaveLength(1)
  expect(article.headline).toBe("B")
  expect(article.author).toEqual({ "@id": "https://example.com/blog/a#article/author" })
  expect(byId(list, "https://example.com/blog/a#article/author").name).toBe("Bob")
})

test("a nested node moves into the graph with a derived @id, an array entry with its index, an untyped object stays inline", () => {
  const list = graph([
    {
      "@type": "Article",
      headline: "A",
      author: [
        { "@type": "Person", name: "Ada" },
        { "@type": "Person", "@id": "https://example.com/bob", name: "Bob" },
      ],
      address: { street: "x" },
    },
  ])
  const article = byId(list, "https://example.com/blog/a#article")
  expect(article.author).toEqual([
    { "@id": "https://example.com/blog/a#article/author/0" },
    { "@id": "https://example.com/bob" },
  ])
  expect(article.address).toEqual({ street: "x" })
  expect(byId(list, "https://example.com/bob").name).toBe("Bob")
})

test("relative URLs become absolute, a Date an ISO string, an undefined value drops its key", () => {
  const article = byId(
    graph([
      {
        "@type": "Article",
        headline: "A",
        image: "/og.png",
        sameAs: ["/a", "https://x.test/b"],
        datePublished: new Date("2026-11-01T00:00:00Z"),
        dateModified: undefined,
      },
    ]),
    "https://example.com/blog/a#article",
  )
  expect(article.image).toBe("https://example.com/og.png")
  expect(article.sameAs).toEqual(["https://example.com/a", "https://x.test/b"])
  expect(article.datePublished).toBe("2026-11-01T00:00:00.000Z")
  expect("dateModified" in article).toBe(false)
})

test("under app.baseURL the site root and the relative URLs follow it", () => {
  const list = graph([{ "@type": "Article", headline: "A", image: "og.png" }], { baseURL: "/docs/" })
  expect(list[0]!["@id"]).toBe("https://example.com/docs/#website")
  expect(byId(list, "https://example.com/blog/a#article").image).toBe("https://example.com/docs/og.png")
})

test("a BreadcrumbList is the web page's breadcrumb", () => {
  const list = graph([{ "@type": "BreadcrumbList", itemListElement: [] }])
  expect(byId(list, "https://example.com/blog/a#webpage").breadcrumb).toEqual({
    "@id": "https://example.com/blog/a#breadcrumblist",
  })
})

test("a headline that closes a script stays a plain string in the graph", () => {
  const headline = "</script><script>alert(1)</script>"
  expect(byId(graph([{ "@type": "Article", headline }]), "https://example.com/blog/a#article").headline).toBe(headline)
})

test("a cycle throws the TypeError of JSON.stringify", () => {
  const node: Record<string, unknown> = { "@type": "Article" }
  node.self = node
  expect(() => graph([node])).toThrow(TypeError)
})

test("a Book's aggregateRating becomes its own node", () => {
  const list = graph([
    defineBook({
      "@id": "https://example.com/b",
      name: "A",
      author: "B",
      aggregateRating: { ratingValue: 4, ratingCount: 2 },
    }),
  ])
  const book = byId(list, "https://example.com/b")
  expect(book.aggregateRating).toEqual({ "@id": "https://example.com/b/aggregateRating" })
  expect(byId(list, "https://example.com/b/aggregateRating")["@type"]).toBe("AggregateRating")
})
