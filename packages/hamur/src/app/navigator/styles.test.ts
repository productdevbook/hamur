import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { HeadInput } from "../head.ts"
import type { Navigator } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import {
  CSS,
  assigned,
  bindNavigator,
  idle,
  install,
  installHead,
  loadPage,
  makeNavigator,
  page,
  quiet,
  root,
  routes,
  routesAnswer,
  uninstall,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

function cssNavigator(
  update: (route: string) => void,
  extraRoutes: LazyRoute[] = [],
  cssURL: (key: string) => Promise<string | undefined> = async (key) => CSS[key],
) {
  navigator = makeNavigator({
    root,
    routes: [...routes, ...extraRoutes],
    layouts: { default: async () => ({ default: "layout" }) },
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => update(ctx.route.name) },
    fetch: async () => routesAnswer({ fast: {} }),
    cssURL,
  })
  return navigator
}

test("a navigation links the target's missing stylesheets in cascade order, waits for them, and removes the old page's after update", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/layout.css" },
    { href: "/index.css" },
    { href: "/head.css", scoped: false },
  ])
  const seen: Array<{ route: string; head: string[] }> = []
  const nav = cssNavigator((route) => void seen.push({ route, head: dom.hrefs() }))
  const done = nav.navigate("/plain")
  await idle()
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "/layout.css",
    "/index.css",
    "/plain.css",
    "/head.css (global)",
  ])
  expect(seen).toEqual([])
  dom.find("/root.css").fire("load")
  await idle()
  expect(seen).toEqual([])
  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => void errors.push(args.join(" "))
  try {
    dom.find("/plain.css").fire("error")
    await done
  } finally {
    console.error = original
  }
  expect(errors).toEqual(["[hamur] The stylesheet /plain.css did not load."])
  expect(seen).toEqual([
    {
      route: "plain",
      head: ["/global.css (global)", "/root.css", "/layout.css", "/index.css", "/plain.css", "/head.css (global)"],
    },
  ])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/plain.css", "/head.css (global)"])
})

test("a navigation keeps the old page's stylesheet a document's component also has", async () => {
  const dom = installHead([{ href: "/layout.css" }, { href: "/index.css" }, { href: "/alert.css", component: true }])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) dom.find(href).fire("load")
  await done
  expect(dom.hrefs()).toContain("/alert.css")
  expect(dom.hrefs()).not.toContain("/index.css")
})

test("a navigation links a missing layout's stylesheet in front of a document component's, and the page's after it", async () => {
  const dom = installHead([{ href: "/old.css" }, { href: "/alert.css", scoped: false, component: true }])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/layout.css", "/plain.css"]) dom.find(href).fire("load")
  await done
  expect(dom.hrefs()).toEqual(["/root.css", "/layout.css", "/alert.css (global)", "/plain.css"])
})

test("a missing layout's stylesheet goes in front of one a component shares with the old page", async () => {
  const dom = installHead([{ href: "/root.css" }, { href: "/old.css" }, { href: "/alert.css", component: true }])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/layout.css", "/plain.css"]) dom.find(href).fire("load")
  await done
  expect(dom.hrefs()).toEqual(["/root.css", "/layout.css", "/alert.css", "/plain.css"])
})

test("a page's stylesheet that was an earlier layout's goes behind a document component's", async () => {
  const dom = installHead([{ href: "/root.css" }, { href: "/alert.css", scoped: false, component: true }])
  const bare = (name: string): LazyRoute => ({
    ...page(name, `/${name}`),
    component: async () => ({ default: name, meta: { layout: false } }),
  })
  const css: Record<string, string> = {
    root: "/root.css",
    "layout/default": "/shared.css",
    "route/last": "/shared.css",
  }
  const nav = cssNavigator(
    () => {},
    [bare("between"), bare("last")],
    async (key) => css[key],
  )
  const first = nav.navigate("/plain")
  await idle()
  dom.find("/shared.css").fire("load")
  await first
  expect(dom.hrefs()).toEqual(["/root.css", "/shared.css", "/alert.css (global)"])
  await nav.navigate("/between")
  expect(dom.hrefs()).toEqual(["/root.css", "/alert.css (global)"])
  const last = nav.navigate("/last")
  await idle()
  dom.find("/shared.css").fire("load")
  await last
  expect(dom.hrefs()).toEqual(["/root.css", "/alert.css (global)", "/shared.css"])
})

test("the stylesheets a navigation links get .nonce from the csp-nonce meta", async () => {
  const dom = installHead(
    [{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }],
    "bWV0YS1ub25jZQ==",
  )
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect(dom.find(href).nonce).toBe("bWV0YS1ub25jZQ==")
    dom.find(href).fire("load")
  }
  await done
  expect(dom.find("/layout.css").nonce).toBeUndefined()
})

test("a style prefetch link gets no nonce: default-src governs it, which holds none", async () => {
  const dom = installHead(
    [{ href: "/global.css", scoped: false }, { href: "/root.css" }, { href: "/layout.css" }, { href: "/index.css" }],
    "bWV0YS1ub25jZQ==",
  )
  await cssNavigator(() => {}).prefetch("/plain")
  expect(dom.find("/plain.css").nonce).toBeUndefined()
})

test("a stylesheet a navigation links gets integrity and crossorigin; a style prefetch gets the same crossorigin and no integrity", async () => {
  const integrity: Record<string, string> = { "/root.css": "sha384-cm9vdA==", "/plain.css": "sha384-cGxhaW4=" }
  const subresourceNavigator = () =>
    (navigator = makeNavigator({
      root,
      routes,
      layouts: { default: async () => ({ default: "layout" }) },
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({ fast: {} }),
      cssURL: async (key) => CSS[key],
      subresource: (url) => ({ ...(integrity[url] ? { integrity: integrity[url] } : {}), crossOrigin: "anonymous" }),
    }))
  const prefetched = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  await subresourceNavigator().prefetch("/plain")
  expect(Object.fromEntries(prefetched.find("/plain.css").attributes)).toEqual({ crossorigin: "anonymous" })

  const dom = installHead([{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }])
  const done = subresourceNavigator().navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect(Object.fromEntries(dom.find(href).attributes)).toEqual({
      "data-hamur-css": "",
      integrity: integrity[href],
      crossorigin: "anonymous",
    })
    dom.find(href).fire("load")
  }
  await done
})

test("without the csp-nonce meta the stylesheets a navigation links get no nonce", async () => {
  const dom = installHead([{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect("nonce" in dom.find(href)).toBe(false)
    dom.find(href).fire("load")
  }
  await done
})

test("a stylesheet the document already links is neither added again nor awaited", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const seen: string[] = []
  const nav = cssNavigator((route) => void seen.push(route))
  await nav.navigate("/fast")
  expect(seen).toEqual(["fast"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css"])
})

test("a style[data-hamur-href] is the stylesheet with that URL: a navigation adds no link for it and a prefetch skips it", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
    { href: "/plain.css", inline: true },
  ])
  const seen: string[] = []
  const nav = cssNavigator((route) => void seen.push(route))
  await nav.prefetch("/plain")
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css", "style:/plain.css"])
  await nav.navigate("/plain")
  expect(seen).toEqual(["plain"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "style:/plain.css"])
})

test("leaving a route removes its style[data-hamur-css] like a link; an inlined global sheet stays", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false, inline: true },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css", inline: true },
  ])
  await cssNavigator(() => {}).navigate("/fast")
  expect(dom.hrefs()).toEqual(["style:/global.css (global)", "/root.css", "/layout.css"])
})

test("a stylesheet a navigation adds goes after the document's last route sheet, inlined or linked", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/layout.css", inline: true },
    { href: "/index.css", inline: true },
  ])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "style:/layout.css",
    "style:/index.css",
    "/plain.css",
  ])
  for (const href of ["/root.css", "/plain.css"]) dom.find(href).fire("load")
  await done
})

test("a navigation that stops removes the stylesheets it added and keeps the page's own", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const seen: string[] = []
  const hang: LazyRoute = { name: "hang", path: "/hang", children: [], component: () => new Promise(() => {}) }
  const nav = cssNavigator((route) => void seen.push(route), [hang])
  const first = nav.navigate("/plain")
  await idle()
  expect(dom.hrefs()).toContain("/plain.css")
  void nav.navigate("/hang")
  dom.find("/plain.css").fire("load")
  await first
  expect(seen).toEqual([])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
})

test("a stylesheet lookup that fails on a prefetch is not kept: the navigation asks again and links the page's stylesheets", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  let failing = true
  const asked: string[] = []
  const seen: Array<{ route: string; head: string[] }> = []
  const nav = cssNavigator(
    (route) => void seen.push({ route, head: dom.hrefs() }),
    [],
    async (key) => {
      asked.push(key)
      if (failing) throw new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/g.js")
      return CSS[key]
    },
  )
  await nav.prefetch("/plain")
  await idle()
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
  failing = false
  const before = asked.filter((key) => key === "route/plain").length
  const done = nav.navigate("/plain")
  await idle()
  expect(asked.filter((key) => key === "route/plain").length).toBe(before + 1)
  dom.find("/plain.css").fire("load")
  await done
  expect(seen).toEqual([
    { route: "plain", head: ["/global.css (global)", "/root.css", "/layout.css", "/index.css", "/plain.css"] },
  ])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/plain.css"])
})

test("a stylesheet lookup that fails during a navigation fails it as a chunk error: no render, and the page keeps its stylesheets", () =>
  quiet(async () => {
    const dom = installHead([
      { href: "/global.css", scoped: false },
      { href: "/root.css" },
      { href: "/layout.css" },
      { href: "/index.css" },
    ])
    const seen: string[] = []
    const nav = cssNavigator(
      (route) => void seen.push(route),
      [],
      async () => {
        throw new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/g.js")
      },
    )
    await nav.navigate("/plain")
    expect(seen).toEqual([])
    expect(assigned).toEqual(["http://localhost/plain"])
    expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
  }))

test("a navigation whose stylesheet lookup answers after a newer one started links nothing and keeps the newer one's", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const seen: string[] = []
  const nav = cssNavigator(
    (route) => void seen.push(route),
    [],
    async (key) => {
      if (key === "route/plain") await gate
      return CSS[key]
    },
  )
  const older = nav.navigate("/plain")
  await idle()
  await nav.navigate("/fast")
  expect(seen).toEqual(["fast"])
  release()
  await older
  await idle()
  expect(seen).toEqual(["fast"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css"])
})

test("prefetch adds rel=prefetch as=style for each target stylesheet the document lacks", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const nav = cssNavigator(() => {})
  await nav.prefetch("/plain")
  await nav.prefetch("/plain")
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "/layout.css",
    "/index.css",
    "prefetch:/plain.css (global)",
  ])
  expect(dom.find("/plain.css").as).toBe("style")
})

describe("prefetched preload hints", () => {
  const hero: LazyRoute = {
    ...loadPage("hero", "/hero"),
    sharedLoader: async () => ({
      load: () => "hero",
      head: (): HeadInput => ({
        link: [
          { rel: "preload", href: "/hero.webp", as: "image", fetchpriority: "high", imagesrcset: "/hero.webp 1x" },
          { rel: "stylesheet", href: "/hero.css" },
          { rel: "modulepreload", href: "/hero.js" },
        ],
      }),
    }),
  }

  function heroNavigator(prefetchPreloadTags: boolean) {
    const dom = installHead([{ href: "/global.css", scoped: false }])
    navigator = makeNavigator({
      root,
      routes: [...routes, hero],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
      prefetchPreloadTags,
    })
    return { dom, nav: navigator }
  }

  test("a prefetch that ran the loads adds one rel=prefetch link for a head preload, once, and drops fetchpriority and imagesrcset", async () => {
    const { dom, nav } = heroNavigator(true)
    await nav.prefetch("/hero")
    await nav.prefetch("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)", "prefetch:/hero.webp (global)"])
    const added = dom.find("/hero.webp")
    expect(added.as).toBe("image")
    expect(added.attributes.has("fetchpriority")).toBe(false)
    expect(added.attributes.has("imagesrcset")).toBe(false)
  })

  test("the next committed navigation removes the hints", async () => {
    const { dom, nav } = heroNavigator(true)
    await nav.prefetch("/hero")
    await nav.navigate("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)"])
  })

  test("without app.prefetchPreloadTags a prefetch adds nothing", async () => {
    const { dom, nav } = heroNavigator(false)
    await nav.prefetch("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)"])
  })
})
