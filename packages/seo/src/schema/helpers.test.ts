import { expect, test } from "bun:test"
import type { SchemaNode } from "../schema.ts"
import * as schema from "../schema.ts"

test("a helper returns its @type first and the input as given", () => {
  expect(schema.defineArticle({ headline: "x", author: "Ada" })).toEqual({
    "@type": "Article",
    headline: "x",
    author: "Ada",
  })
  expect(schema.defineBlogPosting({ headline: "x" })["@type"]).toBe("BlogPosting")
  expect(schema.defineSoftwareApp({ name: "App" })["@type"]).toBe("SoftwareApplication")
  expect(schema.defineFaqPage({ mainEntity: [] })["@type"]).toBe("FAQPage")
})

test("defineWebPage takes a subtype as @type", () => {
  expect(schema.defineWebPage()["@type"]).toBe("WebPage")
  expect(schema.defineWebPage({ "@type": "AboutPage" })["@type"]).toBe("AboutPage")
})

test("a helper's result is a SchemaNode", () => {
  const node: SchemaNode = schema.defineProduct({ name: "x", offers: [{ price: 1, priceCurrency: "USD" }] })
  expect(node["@type"]).toBe("Product")
})

test("every schema helper is exported", () => {
  const names = [
    "WebSite",
    "WebPage",
    "Organization",
    "Person",
    "LocalBusiness",
    "Article",
    "BlogPosting",
    "Product",
    "Offer",
    "AggregateRating",
    "Review",
    "BreadcrumbList",
    "FaqPage",
    "Question",
    "HowTo",
    "Event",
    "Recipe",
    "VideoObject",
    "ImageObject",
    "SoftwareApp",
    "Book",
    "Course",
    "JobPosting",
  ]
  for (const name of names) expect(typeof (schema as Record<string, unknown>)[`define${name}`]).toBe("function")
})

test("types: required properties and value types are checked", () => {
  schema.defineArticle({ headline: "x" })
  // @ts-expect-error headline is required
  schema.defineArticle({})
  // @ts-expect-error price must be a number or a numeric string
  schema.defineProduct({ name: "x", offers: { price: "a" } })
  // @ts-expect-error priceCurrency is required
  schema.defineOffer({ price: 1 })
  // @ts-expect-error address is required
  schema.defineLocalBusiness({ name: "x" })
  // @ts-expect-error ratingCount or reviewCount is required
  schema.defineAggregateRating({ ratingValue: 4 })
  schema.defineAggregateRating({ ratingValue: 4, reviewCount: 3 })
  schema.defineJobPosting({ title: "t", description: "d", datePosted: new Date(), hiringOrganization: "Acme" })
})

test("defineBook takes aggregateRating and review, typed like Product", () => {
  const book = schema.defineBook({
    name: "A",
    author: "B",
    aggregateRating: schema.defineAggregateRating({ ratingValue: 4, ratingCount: 2 }),
    review: [{ reviewRating: { ratingValue: 5 }, author: "C" }],
  })
  expect(book["@type"]).toBe("Book")
  // @ts-expect-error ratingCount or reviewCount is required
  schema.defineBook({ name: "A", author: "B", aggregateRating: { ratingValue: 4 } })
})
