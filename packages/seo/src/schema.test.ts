import { expect, test } from "bun:test"
import { buildGraph } from "./schema/graph.ts"
import { defineArticle, defineBreadcrumbList, defineFaqPage, definePerson, defineProduct } from "./schema.ts"

const page = "https://example.com/blog/a"
const graph = (nodes: unknown[]) =>
  buildGraph({ siteURL: "https://example.com", baseURL: "/", pageURL: page, name: "Example", nodes: nodes as never })[
    "@graph"
  ] as Array<Record<string, any>>
const byId = (list: Array<Record<string, any>>, id: string) => list.find((node) => node["@id"] === id)!

test("a nested author moves into the graph with its own @id and the article holds a reference", () => {
  const list = graph([defineArticle({ headline: "Hi", author: definePerson({ name: "Ada" }) })])
  expect(byId(list, `${page}#article`).author).toEqual({ "@id": `${page}#article/author` })
  expect(byId(list, `${page}#article/author`)).toEqual({
    "@id": `${page}#article/author`,
    "@type": "Person",
    name: "Ada",
  })
})

test("relative url and image values become absolute and a Date an ISO string", () => {
  const list = graph([
    defineArticle({
      headline: "Hi",
      url: "/blog/a",
      image: ["/a.png", "https://cdn.example.com/b.png"],
      datePublished: new Date("2026-11-25T10:00:00Z"),
    }),
  ])
  expect(byId(list, `${page}#article`)).toMatchObject({
    url: "https://example.com/blog/a",
    image: ["https://example.com/a.png", "https://cdn.example.com/b.png"],
    datePublished: "2026-11-25T10:00:00.000Z",
  })
})

test("an Article and a BreadcrumbList share one graph with the page linked to the breadcrumb", () => {
  const list = graph([
    defineArticle({ headline: "Hi" }),
    defineBreadcrumbList({
      itemListElement: [
        { name: "Home", item: "/" },
        { name: "Blog", item: "/blog" },
      ],
    }),
  ])
  const crumbs = byId(list, `${page}#breadcrumblist`)
  expect(crumbs["@type"]).toBe("BreadcrumbList")
  expect(byId(list, `${page}#webpage`).breadcrumb).toEqual({ "@id": `${page}#breadcrumblist` })
  const first = byId(list, crumbs.itemListElement[0]["@id"])
  expect(first).toMatchObject({ "@type": "ListItem", position: 1, name: "Home", item: "https://example.com/" })
})

test("a Product's offers take the Offer type and move into the graph", () => {
  const list = graph([defineProduct({ name: "Mug", offers: { price: "9.5", priceCurrency: "EUR" } })])
  const product = byId(list, `${page}#product`)
  expect(byId(list, product.offers["@id"])).toMatchObject({ "@type": "Offer", price: "9.5", priceCurrency: "EUR" })
})

test("FAQPage keeps the web page id and its questions become Question and Answer nodes", () => {
  const list = graph([defineFaqPage({ mainEntity: [{ name: "Why?", acceptedAnswer: { text: "Because." } }] })])
  const faq = byId(list, `${page}#webpage`)
  expect(faq["@type"]).toBe("FAQPage")
  const question = byId(list, faq.mainEntity[0]["@id"])
  expect(question["@type"]).toBe("Question")
  expect(byId(list, question.acceptedAnswer["@id"])).toMatchObject({ "@type": "Answer", text: "Because." })
})
