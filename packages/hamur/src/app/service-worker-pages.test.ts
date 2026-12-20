import { expect, test } from "bun:test"
import { emptyClientPaths, type ClientPaths } from "./client-paths.ts"
import { createPageTest } from "./service-worker-pages.ts"

const answers = (pages: string[], paths: Partial<ClientPaths> = {}, baseURL = "/", caseSensitive = true) => {
  const test = createPageTest({ pages, paths: { ...emptyClientPaths(), ...paths }, caseSensitive }, baseURL)
  return (path: string) => test(new URL(path, "http://localhost"))
}

test("a page's address, also one that ends in .html, is the app's; an address no page matches is not", () => {
  const page = answers(["/", "/about", "/item/:id", "/item/:slug"])
  for (const path of ["/", "/about", "/item/1?q=1", "/item/1.html"]) expect([path, page(path)]).toEqual([path, true])
  for (const path of ["/rss.xml", "/nothing", "/item/photo.png", "/item/%E0%A4%A"])
    expect([path, page(path)]).toEqual([path, false])
})

test("below a catch-all page a server route, a proxy, a redirect and a file are not the app's", () => {
  const page = answers(["/**:rest"], {
    server: ["/rss.xml", "/api/export"],
    proxy: ["/cdn/**"],
    redirect: ["/old"],
  })
  expect(page("/anything/at/all")).toBe(true)
  for (const path of ["/rss.xml", "/api/export", "/cdn/a", "/old", "/report.pdf"])
    expect([path, page(path)]).toEqual([path, false])
})

test("addresses are read below the base URL, and by app.caseSensitive", () => {
  const page = answers(["/about"], {}, "/docs/", false)
  expect([page("/docs/about"), page("/docs/About"), page("/about")]).toEqual([true, true, false])
  expect(answers(["/about"])("/About")).toBe(false)
})
