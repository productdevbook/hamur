import { expect, test } from "bun:test"
import { addPrerenderRoutes, collectPrerenderRoutes } from "../shared/prerender.ts"
import { cacheFork } from "./cache.ts"
import { createEvent } from "./event.ts"
import { prerenderRoutes } from "./prerender-routes.ts"

const event = (request: Request) => createEvent(request)

test("a request that collects gets the paths in call order", () => {
  const request = new Request("http://localhost/sitemap.xml")
  const paths = collectPrerenderRoutes(request)
  prerenderRoutes(event(request), "/sitemap-1.xml")
  prerenderRoutes(event(request), "/sitemap-2.xml", "/sitemap-3.xml")
  expect(paths).toEqual(["/sitemap-1.xml", "/sitemap-2.xml", "/sitemap-3.xml"])
})

test("a request that does not collect is left alone, and addPrerenderRoutes says so", () => {
  const request = new Request("http://localhost/sitemap.xml")
  expect(() => prerenderRoutes(event(request), "/sitemap-1.xml")).not.toThrow()
  expect(addPrerenderRoutes(request, ["/a"])).toBe(false)
})

test("a cache fork hands the paths to the request it was made for", () => {
  const request = new Request("http://localhost/sitemap.xml")
  const paths = collectPrerenderRoutes(request)
  const fork = cacheFork(event(request), [])
  expect(fork.request).not.toBe(request)
  prerenderRoutes(fork, "/sitemap-1.xml")
  expect(paths).toEqual(["/sitemap-1.xml"])
})
