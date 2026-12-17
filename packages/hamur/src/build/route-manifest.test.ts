import { expect, test } from "bun:test"
import type { RouteRecord } from "../scan/types.ts"
import { partitionRoutes, patternSegment } from "./route-manifest.ts"

const record = (
  name: string,
  path: string,
  children: RouteRecord[] = [],
  extra: Partial<RouteRecord> = {},
): RouteRecord => ({ name, path, file: `/app/pages/${name}.ts`, children, ...extra })

type Shape = { name: string; children: Shape[] }
const shape = (routes: RouteRecord[]): Shape[] =>
  routes.map((route) => ({ name: route.name, children: shape(route.children) }))
const leaf = (name: string): Shape => ({ name, children: [] })

test("the segment of a pattern is its static first segment; the root, params, catch-alls, mixed segments and optional groups have none", () => {
  expect(patternSegment("/blog")).toBe("blog")
  expect(patternSegment("/blog/:slug")).toBe("blog")
  expect(patternSegment("/café/x")).toBe("café")
  expect(patternSegment("/smileys/\\:-)")).toBe("smileys")
  expect(patternSegment("/\\:-)")).toBe(":-)")
  for (const pattern of ["/", "/:lang", "/:lang?", "/**:path", "/**:path?", "/:category-:id", "/:lang?-docs", "/v:n?"])
    expect({ pattern, segment: patternSegment(pattern) }).toEqual({ pattern, segment: undefined })
  expect(patternSegment("/.hidden")).toBeUndefined()
  expect(patternSegment("/About", false)).toBe("about")
  expect(patternSegment("/About")).toBe("About")
})

test("the root stays in the client entry and each static first segment gets one route manifest with its parents", () => {
  const routes = [
    record("index", "/"),
    record("blog", "/blog", [record("blog-index", "/blog"), record("blog-slug", "/blog/:slug")]),
    record("about", "/about"),
    record("docs-all", "/docs/**:path"),
  ]
  const { entry, segments } = partitionRoutes(routes)
  expect(shape(entry)).toEqual([leaf("index")])
  expect([...segments.keys()]).toEqual(["about", "blog", "docs"])
  expect(shape(segments.get("blog")!)).toEqual([{ name: "blog", children: [leaf("blog-index"), leaf("blog-slug")] }])
  expect(shape(segments.get("about")!)).toEqual([leaf("about")])
  expect(shape(segments.get("docs")!)).toEqual([leaf("docs-all")])
})

test("a dynamic first segment and a catch-all at the root stay in the client entry, with the parents that lead to them", () => {
  const routes = [
    record("lang", "/:lang", [record("lang-about", "/:lang/about")]),
    record("all", "/**:path"),
    record("shop", "/shop"),
    record("layout", "/", [record("layout-pricing", "/pricing"), record("layout-user", "/:user")], { pathless: true }),
  ]
  const { entry, segments } = partitionRoutes(routes)
  expect(shape(entry)).toEqual([
    { name: "lang", children: [leaf("lang-about")] },
    leaf("all"),
    { name: "layout", children: [leaf("layout-user")] },
  ])
  expect([...segments.keys()]).toEqual(["pricing", "shop"])
  expect(shape(segments.get("pricing")!)).toEqual([{ name: "layout", children: [leaf("layout-pricing")] }])
  expect(segments.get("pricing")![0]!.pathless).toBe(true)
})

test("a page whose alias has another first segment is in both route manifests, and in the entry when the alias is dynamic", () => {
  const { entry, segments } = partitionRoutes([record("team", "/team", [], { aliases: ["/people", "/:org/team"] })])
  expect(shape(entry)).toEqual([leaf("team")])
  expect(shape(segments.get("team")!)).toEqual([leaf("team")])
  expect(shape(segments.get("people")!)).toEqual([leaf("team")])
})

test("a page with an optional param before a static segment is in the entry and in the route manifest of that segment", () => {
  const { entry, segments } = partitionRoutes([record("lang-about", "/:lang?/about")])
  expect(shape(entry)).toEqual([leaf("lang-about")])
  expect([...segments.keys()]).toEqual(["about"])
  expect(shape(segments.get("about")!)).toEqual([leaf("lang-about")])
})

test("a slot travels with its page: its pages and intercepting routes are in the page's route manifest", () => {
  const slot = {
    routes: [record("dash@team-members", "/dash/members")],
    default: "/app/pages/dash/@team/default.ts",
    intercepts: [record("dash@team-(.)photo", "/photo/:id", [], { intercept: "." })],
  }
  const { entry, segments } = partitionRoutes([
    record("dash", "/dash", [record("dash-index", "/dash")], { slots: { team: slot } }),
  ])
  expect(entry).toEqual([])
  const [dash] = segments.get("dash")!
  expect(dash!.slots).toEqual({ team: slot })
  expect([...segments.keys()]).toEqual(["dash"])
})

test("under app.caseSensitive false the segments are lower-cased, so /About and /about share one file", () => {
  const { segments } = partitionRoutes([record("About", "/About"), record("about-team", "/about/team")], false)
  expect([...segments.keys()]).toEqual(["about"])
  expect(shape(segments.get("about")!)).toEqual([leaf("About"), leaf("about-team")])
})
