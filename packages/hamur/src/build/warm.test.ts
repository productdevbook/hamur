import { expect, test } from "bun:test"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext } from "./context.ts"
import { cachedPaths } from "./warm.ts"

const page = (name: string, path: string, children: RouteRecord[] = []): RouteRecord => ({
  name,
  path,
  file: `${name}.ts`,
  children,
})

const cached = (serverRoutes: Array<{ path: string; method?: string }>) =>
  cachedPaths({
    options: { app: { caseSensitive: true } },
    routeRules: { "/**": { swr: 60 } },
    routes: [page("shop", "/shop", [page("shop-view", "/shop/:view?")]), page("about", "/about")],
    fixedParams: { "shop-view": { names: ["view"], sets: [["a"]] } },
    serverRoutes,
  } as unknown as HamurContext)

test("an address a fixed page refuses is warmed only where a server route answers its GET", () => {
  expect(cached([])).toEqual(["/about"])
  expect(cached([{ path: "/:slug", method: "GET" }])).toEqual(["/about", "/shop"])
  expect(cached([{ path: "/:slug" }])).toEqual(["/about", "/shop"])
  expect(cached([{ path: "/:slug", method: "POST" }])).toEqual(["/about"])
  expect(
    cached([
      { path: "/:slug", method: "GET" },
      { path: "/shop", method: "POST" },
    ]),
  ).toEqual(["/about"])
})
