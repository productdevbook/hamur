import type { JsonLdGraph } from "hamur/app"
import type { SchemaNode } from "../schema.ts"

export interface GraphInput {
  siteURL: string
  baseURL: string
  pageURL: string
  name?: string
  description?: string
  identity?: SchemaNode
  nodes: SchemaNode[]
}

type Node = Record<string, unknown>

const URL_KEYS = new Set(["url", "image", "logo", "item", "contentUrl", "thumbnailUrl", "embedUrl", "sameAs"])
const WEB_PAGES = new Set([
  "WebPage",
  "AboutPage",
  "CheckoutPage",
  "CollectionPage",
  "ContactPage",
  "FAQPage",
  "ItemPage",
  "MedicalWebPage",
  "ProfilePage",
  "QAPage",
  "RealEstateListing",
  "SearchResultsPage",
])
const ARTICLES = new Set(["Article", "BlogPosting", "NewsArticle", "TechArticle", "Report", "ScholarlyArticle"])

const isPlain = (value: unknown): value is Node => {
  if (typeof value !== "object" || value === null || value instanceof Date) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

const typesOf = (node: Node): string[] =>
  [node["@type"]].flat().filter((type): type is string => typeof type === "string")

/** URL strings made absolute, a `Date` an ISO string, an `undefined` value dropped. */
function clean(value: unknown, key: string | undefined, root: URL, path: object[]): unknown {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "string") {
    if (key === undefined || !URL_KEYS.has(key)) return value
    try {
      return new URL(value, root).href
    } catch {
      return value
    }
  }
  const array = Array.isArray(value)
  if (!array && !isPlain(value)) return value
  if (path.includes(value as object)) throw new TypeError("Converting circular structure to JSON")
  path.push(value as object)
  try {
    if (array) return (value as unknown[]).map((item) => clean(item, key, root, path))
    const out: Node = {}
    for (const [name, item] of Object.entries(value as Node))
      if (item !== undefined) out[name] = clean(item, name, root, path)
    return out
  } finally {
    path.pop()
  }
}

/** The page's graph: the default nodes, then each node of `nodes` in order, merged by `@id`. */
export function buildGraph(input: GraphInput): JsonLdGraph {
  const root = new URL(input.baseURL.endsWith("/") ? input.baseURL : `${input.baseURL}/`, input.siteURL)
  const websiteId = `${root.href}#website`
  const identityId = `${root.href}#identity`
  const webpageId = `${input.pageURL}#webpage`
  const nodes = new Map<string, Node>()
  const counts = new Map<string, number>()

  const register = (node: Node, id: string): void => {
    let target = nodes.get(id)
    if (!target) nodes.set(id, (target = { "@id": id }))
    for (const [name, value] of Object.entries(node)) if (name !== "@id") target[name] = lift(value, id, name)
  }
  const liftOne = (value: unknown, fallback: string): unknown => {
    if (!isPlain(value) || !("@type" in value)) return value
    const id = typeof value["@id"] === "string" ? value["@id"] : fallback
    register(value, id)
    return { "@id": id }
  }
  const lift = (value: unknown, parent: string, name: string): unknown =>
    Array.isArray(value)
      ? value.map((item, index) => liftOne(item, `${parent}/${name}/${index}`))
      : liftOne(value, `${parent}/${name}`)
  const idOf = (node: Node): string => {
    if (typeof node["@id"] === "string") return node["@id"]
    const type = typesOf(node)[0] ?? "Thing"
    if (type === "WebSite") return websiteId
    if (WEB_PAGES.has(type)) return webpageId
    const base = `${input.pageURL}#${type.toLowerCase()}`
    const count = (counts.get(base) ?? 0) + 1
    counts.set(base, count)
    return count === 1 ? base : `${base}-${count}`
  }
  const add = (node: unknown): void => {
    const cleaned = clean(node, undefined, root, []) as Node
    register(cleaned, idOf(cleaned))
  }

  add({ "@type": "WebSite", "@id": websiteId, url: root.href, name: input.name, description: input.description })
  if (input.identity) add({ ...input.identity, "@id": identityId })
  add({ "@type": "WebPage", "@id": webpageId, url: input.pageURL })
  for (const node of input.nodes) add(node)

  const reference = (id: string) => ({ "@id": id })
  const breadcrumb = [...nodes].find(([, node]) => typesOf(node).includes("BreadcrumbList"))?.[0]
  for (const node of nodes.values()) {
    const types = typesOf(node)
    if (types.some((type) => WEB_PAGES.has(type))) {
      node.isPartOf ??= reference(websiteId)
      if (breadcrumb && node["@id"] === webpageId) node.breadcrumb ??= reference(breadcrumb)
    }
    if (input.identity && types.some((type) => type === "WebSite" || ARTICLES.has(type)))
      node.publisher ??= reference(identityId)
    if (types.some((type) => ARTICLES.has(type))) node.mainEntityOfPage ??= reference(webpageId)
  }
  return { "@context": "https://schema.org", "@graph": [...nodes.values()] as JsonLdGraph["@graph"] }
}
