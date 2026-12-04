import { expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { setRoutePaths } from "../../../hamur/src/app/route-paths.ts"
import { breadcrumbItems, breadcrumbNodes, routeOf, type BreadcrumbEnv } from "./breadcrumbs.ts"
import { setSchemaStore, type SchemaStore } from "./schema-store.ts"

const pages = new Set(["/", "/docs", "/docs/getting-started/install"])
const env = (path: string, extra: Partial<BreadcrumbEnv> = {}): BreadcrumbEnv => ({
  path,
  resolve: (target) =>
    pages.has(target) ? { name: target === "/" ? "index" : target.slice(1).replaceAll("/", "-") } : {},
  titles: { docs: "Docs" },
  ...extra,
})

const INSTALL = "/docs/getting-started/install"

test("one item per prefix, labelled by meta.title or the segment, only the last current", () => {
  const items = breadcrumbItems(env(INSTALL))
  expect(items.map((item) => item.label)).toEqual(["Home", "Docs", "Getting started", "Install"])
  expect(items.map((item) => item.current)).toEqual([false, false, false, true])
})

test("a prefix no page route matches keeps its label and has no link", () => {
  const items = breadcrumbItems(env(INSTALL))
  expect(items.map((item) => item.to)).toEqual(["/", "/docs", undefined, INSTALL])
})

test("the root takes its meta.title when its route has one", () => {
  expect(breadcrumbItems(env("/docs", { titles: { index: "Start" } }))[0]!.label).toBe("Start")
})

test("hideRoot drops the root and overrides index the list after it", () => {
  const items = breadcrumbItems(env(INSTALL), { hideRoot: true, overrides: [undefined, { label: "Guide" }, false] })
  expect(items.map((item) => item.label)).toEqual(["Docs", "Guide"])
})

test("under i18n the prefixes leave the locale and every link is the localized path", () => {
  const i18n = {
    localeOf: (path: string) => ({ code: path.startsWith("/fr") ? "fr" : "en" }),
    localePath: (to: string, code: string) => (code === "fr" ? `/fr${to === "/" ? "" : to}` : to),
  }
  const fr = new Set(["/fr", "/fr/docs", `/fr${INSTALL}`])
  const items = breadcrumbItems({
    path: `/fr${INSTALL}`,
    i18n,
    titles: { docs___fr: "Documents" },
    resolve: (target) => (fr.has(target) ? { name: target === "/fr/docs" ? "docs___fr" : "page___fr" } : {}),
  })
  expect(items.map((item) => item.to)).toEqual(["/fr", "/fr/docs", undefined, `/fr${INSTALL}`])
  expect(items[1]!.label).toBe("Documents")
})

test("the node numbers the items, leaves out the item of a crumb without a link, and is absent without schemaOrg", () => {
  const app = {} as AppContext
  setSchemaStore(app, { titles: {}, urlOf: (path: string) => `https://example.com${path}` } as unknown as SchemaStore)
  const items = breadcrumbItems(env(INSTALL))
  const [node] = breadcrumbNodes(app, items, {})
  expect(node).toMatchObject({
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://example.com/" },
      { position: 2, name: "Docs", item: "https://example.com/docs" },
      { position: 3, name: "Getting started" },
      { position: 4, name: "Install", item: `https://example.com${INSTALL}` },
    ],
  })
  expect((node as unknown as { itemListElement: object[] }).itemListElement[2]).not.toHaveProperty("item")
  expect(breadcrumbNodes(app, items, { schemaOrg: false })).toEqual([])
})

test("a prefix matches from the route list alone, with no page record loaded", () => {
  const app = {} as AppContext
  setSchemaStore(app, { titles: {}, base: "/app" } as unknown as SchemaStore)
  setRoutePaths(
    [
      { name: "docs", path: "/docs" },
      { name: "post", path: "/docs/:slug" },
    ],
    "/app",
  )
  const items = breadcrumbItems({ path: "/docs/intro", resolve: (path) => routeOf(app, path), titles: {} })
  expect(items.map((item) => item.to)).toEqual([undefined, "/docs", "/docs/intro"])
  expect(routeOf(app, "/nothing")).toEqual({})
})
