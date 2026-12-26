import { describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { RouteMatch } from "../adapter/types.ts"
import type { AppContext } from "./app.ts"
import { setSearchCodec } from "./search-codec.ts"
import { createHref } from "./location.ts"
import {
  LINK_DEFAULTS,
  addLinkResolver,
  createLinkSlot,
  linkAttributes,
  linkDefaultsOf,
  linkExtraAttributes,
  linkPrefetchProps,
  linkRel,
  linkState,
  relativeTarget,
  resolveLinkTarget,
  resolveRelative,
} from "./link.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const record = (name: string, path: string): RouteMatch => ({ name, path, meta: {} })
const route = (
  path: string,
  matched: RouteMatch[] = [],
  params: Record<string, string | string[]> = {},
  query: Record<string, string | string[]> = {},
) => ({ path, params, matched, query })

test("active links follow the canonical pattern, params and codec on a reused match", () => {
  const match = record("page", "/canonical")
  const current = route("/alias", [match])
  expect(linkState("/canonical", current).exact).toBe(true)
  match.path = "/next"
  expect(linkState("/canonical", current).active).toBe(false)
  expect(linkState("/next", current).exact).toBe(true)
  try {
    let calls = 0
    setSearchCodec({
      parse: () => ({}),
      stringify: () => {
        calls++
        return ""
      },
    })
    expect(linkState("/next", current).exact).toBe(true)
    expect(linkState("/next", current).exact).toBe(true)
    expect(calls).toBe(2)
  } finally {
    setSearchCodec(undefined)
  }
  match.path = "/:id"
  current.params.id = "one"
  expect(linkState("/one", current).exact).toBe(true)
  current.params.id = "two"
  expect(linkState("/one", current).active).toBe(false)
  expect(linkState("/two", current).exact).toBe(true)
})

test("a link to the current path is active and exact", () => {
  expect(linkState("/about", route("/about"))).toEqual({ active: true, exact: true })
  expect(linkState("/about#h", route("/about"))).toEqual({ active: true, exact: true })
  expect(linkState("/about/", route("/about"))).toEqual({ active: true, exact: true })
  expect(linkState("/about", route("/about/"))).toEqual({ active: true, exact: true })
  expect(linkState("/", route("/"))).toEqual({ active: true, exact: true })
})

describe("the exact-active state counts the query", () => {
  test("a link with another query is active, not exact", () => {
    expect(linkState("/?lib=vue", route("/", [], {}, { lib: "react" }))).toEqual({ active: true, exact: false })
    expect(linkState("/", route("/", [], {}, { lib: "react" }))).toEqual({ active: true, exact: false })
    expect(linkState("/?lib=react", route("/"))).toEqual({ active: true, exact: false })
  })

  test("the same query is exact, in any key order and with the hash left out", () => {
    expect(linkState("/?lib=react", route("/", [], {}, { lib: "react" }))).toEqual({ active: true, exact: true })
    expect(linkState("/list?b=2&a=1#top", route("/list", [], {}, { a: "1", b: "2" }))).toEqual({
      active: true,
      exact: true,
    })
    expect(linkState("/list?a=1&b=2", route("/list", [], {}, { b: "2", a: "1" }))).toEqual({
      active: true,
      exact: true,
    })
  })

  test("a repeated key keeps its values in order and a missing or extra key is not exact", () => {
    const current = route("/list", [], {}, { tag: ["a", "b"] })
    expect(linkState("/list?tag=a&tag=b", current).exact).toBe(true)
    expect(linkState("/list?tag=b&tag=a", current).exact).toBe(false)
    expect(linkState("/list?tag=a", current).exact).toBe(false)
    expect(linkState("/list?tag=a&tag=b&x=1", current).exact).toBe(false)
  })

  test("an encoded query equals its decoded route value", () => {
    expect(linkState("/s?q=a%20b", route("/s", [], {}, { q: "a b" })).exact).toBe(true)
    expect(linkState("/s?q=a+b", route("/s", [], {}, { q: "a b" })).exact).toBe(true)
  })

  test("a parent link stays active on path alone and never exact", () => {
    const matched = [record("nested", "/nested"), record("nested-child", "/nested/child")]
    expect(linkState("/nested?x=1", route("/nested/child", matched, {}, { x: "1" }))).toEqual({
      active: true,
      exact: false,
    })
  })
})

test("an encoded slash is part of its segment, not a separator", () => {
  const current = route("/items/a%2Fb")
  expect(linkState("/items/a/b", current)).toEqual({ active: false, exact: false })
  expect(linkState("/items/a%2fb", current)).toEqual({ active: true, exact: true })
  expect(linkState("/caf%C3%A9", route("/café"))).toEqual({ active: true, exact: true })
})

test("another path is neither, and / is not a parent of everything", () => {
  expect(linkState("/", route("/about"))).toEqual({ active: false, exact: false })
  expect(linkState("/about", route("/"))).toEqual({ active: false, exact: false })
  expect(linkState("/abo", route("/about"))).toEqual({ active: false, exact: false })
})

test("a link to the page's own path is active and exact on an alias of it, with its params filled in", () => {
  const about = [record("about", "/about")]
  expect(linkState("/about", route("/team", about))).toEqual({ active: true, exact: true })
  expect(linkState("/about?tab=a", route("/team", about))).toEqual({ active: true, exact: false })
  expect(linkState("/team", route("/team", about))).toEqual({ active: true, exact: true })
  const post = [record("blog", "/blog"), record("blog-slug", "/blog/:slug")]
  const alias = route("/p/hello", post, { slug: "hello" })
  expect(linkState("/blog/hello", alias)).toEqual({ active: true, exact: true })
  expect(linkState("/blog/other", alias)).toEqual({ active: false, exact: false })
  expect(linkState("/blog", alias)).toEqual({ active: true, exact: false })
})

test("a nested parent is active only", () => {
  const matched = [record("nested", "/nested"), record("nested-child", "/nested/child")]
  expect(linkState("/nested", route("/nested/child", matched))).toEqual({ active: true, exact: false })
  expect(linkState("/nested/child", route("/nested/child", matched))).toEqual({ active: true, exact: true })
  expect(linkState("/other", route("/nested/child", matched))).toEqual({ active: false, exact: false })
})

test("a parent with params is filled from route.params", () => {
  const matched = [record("shop-id", "/shop/:id"), record("shop-id-edit", "/shop/:id/edit")]
  const current = route("/shop/a%20b/edit", matched, { id: "a b" })
  expect(linkState("/shop/a%20b", current)).toEqual({ active: true, exact: false })
  expect(linkState("/shop/c", current)).toEqual({ active: false, exact: false })
})

test("external, relative and query- or hash-only targets are neither", () => {
  for (const to of ["https://x", "//x/about", "about", "#h", "?x=1", "mailto:a@b.c"])
    expect(linkState(to, route("/about"))).toEqual({ active: false, exact: false })
})

describe("resolveRelative", () => {
  const user = route("/users/5/", [record("users-id", "/users/:id")], { id: "5" })

  test('relative "route" climbs and descends from the filled pattern, not the URL', () => {
    expect(resolveRelative("..", user, "route")).toBe("/users")
    expect(resolveRelative("./edit", user, "route")).toBe("/users/5/edit")
    expect(resolveRelative("edit", user, "route")).toBe("/users/5/edit")
    expect(resolveRelative(".", user, "route")).toBe("/users/5")
    expect(resolveRelative("../..", user, "route")).toBe("/")
    expect(resolveRelative("../../..", user, "route")).toBe("/")
    expect(resolveRelative("../new/?a=1#h", user, "route")).toBe("/users/new/?a=1#h")
  })

  test("the URL path does not matter for a route-relative target", () => {
    expect(resolveRelative("./edit", route("/users/5", user.matched, user.params), "route")).toBe("/users/5/edit")
    expect(resolveRelative("..", route("/users/5/", user.matched, user.params), "route")).toBe("/users")
  })

  test("a catch-all adds its segments and an absent optional param none", () => {
    const docs = route("/docs/a/b", [record("docs", "/docs/**:rest")], { rest: ["a", "b"] })
    expect(resolveRelative("./x", docs, "route")).toBe("/docs/a/b/x")
    expect(resolveRelative("..", docs, "route")).toBe("/docs/a")
    const shop = route("/shop", [record("shop", "/shop/:cat?")], {})
    expect(resolveRelative("./x", shop, "route")).toBe("/shop/x")
    expect(resolveRelative("..", shop, "route")).toBe("/")
  })

  test("an encoded param stays encoded", () => {
    const current = route("/users/a%20b", [record("users-id", "/users/:id")], { id: "a b" })
    expect(resolveRelative("./edit", current, "route")).toBe("/users/a%20b/edit")
  })

  test("without relative a target resolves against the URL path as a browser does", () => {
    expect(resolveRelative("..", user)).toBe("/users/")
    expect(resolveRelative("edit", user)).toBe("/users/5/edit")
    expect(resolveRelative("edit", route("/users/5"))).toBe("/users/edit")
  })

  test("absolute, protocol, query-only, hash-only and empty targets are returned as they are", () => {
    for (const to of ["/x", "//x/y", "https://x", "mailto:a@b.c", "?q=1", "#h", ""])
      expect(resolveRelative(to, user, "route")).toBe(to)
  })

  test("relativeTarget leaves a named location and a target without relative alone", () => {
    const named = { name: "x" } as never
    expect(relativeTarget(named, user, "route")).toBe(named)
    expect(relativeTarget("..", user)).toBe("..")
    expect(relativeTarget("..", user, "route")).toBe("/users")
  })
})

describe("linkRel and linkExtraAttributes", () => {
  test("an other-origin href and target=_blank get noopener noreferrer unless rel or noRel is given", () => {
    expect(linkRel({ href: "https://x.dev" })).toBe("noopener noreferrer")
    expect(linkRel({ href: "//x.dev/a" })).toBe("noopener noreferrer")
    expect(linkRel({ href: "/a", target: "_blank" })).toBe("noopener noreferrer")
    expect(linkRel({ href: "/a" })).toBeUndefined()
    expect(linkRel({ href: "https://x.dev", noRel: true })).toBeUndefined()
    expect(linkRel({ href: "https://x.dev", rel: "nofollow" })).toBeUndefined()
  })

  test("target=_blank is matched without regard to case", () => {
    expect(linkRel({ href: "/a", target: "_Blank" })).toBe("noopener noreferrer")
    expect(linkRel({ href: "/a", target: "_BLANK", noRel: true })).toBeUndefined()
  })

  test("external adds the external token first and keeps the others", () => {
    expect(linkRel({ href: "/a", external: true })).toBe("external")
    expect(linkRel({ href: "https://x.dev", external: true })).toBe("external noopener noreferrer")
    expect(linkRel({ href: "/a", external: true, rel: "nofollow" })).toBe("external nofollow")
    expect(linkRel({ href: "/a", external: true, rel: "EXTERNAL" })).toBe("EXTERNAL")
    expect(linkRel({ href: "https://x.dev", external: true, noRel: true })).toBe("external")
  })

  test("only the props that are set write an attribute", () => {
    expect(linkExtraAttributes({ href: "/a" })).toEqual({})
    expect(linkExtraAttributes({ href: "/a", scroll: true })).toEqual({})
    expect(linkExtraAttributes({ href: "/a", scroll: false, prefetchedClass: "ready" })).toEqual({
      "data-hamur-scroll": "false",
      "data-hamur-prefetched-class": "ready",
    })
  })

  test("prefetchDelay above 0 writes data-hamur-prefetch-delay, except on an external link", () => {
    expect(linkExtraAttributes({ href: "/a", prefetchDelay: 0 })).toEqual({})
    expect(linkExtraAttributes({ href: "/a", prefetchDelay: 50 })).toEqual({ "data-hamur-prefetch-delay": "50" })
    expect(linkExtraAttributes({ href: "/a", prefetchDelay: 50, external: true })).toEqual({ rel: "external" })
    expect(linkAttributes({ href: "/a", prefetchOn: "tap", prefetchDelay: 80 })).toEqual({
      href: "/a",
      "data-hamur-prefetch": "tap",
      "data-hamur-prefetch-delay": "80",
    })
  })
})

describe("linkAttributes", () => {
  test("a default link writes href and data-hamur-prefetch only", () => {
    expect(linkAttributes({ href: "/a" })).toEqual({ href: "/a", "data-hamur-prefetch": "hover visible tap" })
  })

  test('every set prop writes its attribute in order; external writes data-hamur-prefetch="false"', () => {
    const attrs = linkAttributes({
      href: "/a",
      replace: true,
      viewTransition: { types: ["slide"] },
      pendingClass: "busy",
      trim: true,
      mask: "/m",
      unmaskOnReload: false,
      ariaCurrent: "page",
      target: "_blank",
      prefetchedClass: "ready",
      scroll: false,
      keepFocus: true,
      prefetchDelay: 80,
      prefetch: false,
    })
    const expected = {
      "aria-current": "page",
      href: "/a",
      "data-hamur-prefetch": "none",
      "data-hamur-replace": "",
      "data-hamur-view-transition": "slide",
      "data-hamur-pending-class": "busy",
      "data-hamur-trim": "",
      "data-hamur-mask": "/m",
      "data-hamur-unmask": "false",
      target: "_blank",
      rel: "noopener noreferrer",
      "data-hamur-prefetched-class": "ready",
      "data-hamur-scroll": "false",
      "data-hamur-keepfocus": "",
      "data-hamur-prefetch-delay": "80",
    }
    expect(attrs).toEqual(expected)
    expect(Object.keys(attrs)).toEqual(Object.keys(expected))
    expect(linkAttributes({ href: "/a", external: true })).toEqual({
      href: "/a",
      "data-hamur-prefetch": "false",
      rel: "external",
    })
  })
})

describe("createLinkSlot", () => {
  test("navigate prevents the event and calls the router with the target; attrs drops undefined", async () => {
    const calls: unknown[] = []
    const slot = createLinkSlot({
      href: "/b",
      to: "/b",
      attrs: { href: "/b", "data-hamur-replace": undefined, "data-hamur-prefetch": "hover" },
      active: false,
      exact: true,
      pending: false,
      options: { replace: true },
      router: {
        navigate: async (to, options) => (calls.push([to, options]), { type: "cancelled" }),
        prefetch: async () => ({ type: "chunks" }),
      },
    })
    let prevented = false
    const result = await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
    expect(result).toEqual({ type: "cancelled" })
    expect(prevented).toBe(true)
    expect(calls).toEqual([["/b", { replace: true }]])
    expect(slot.attrs).toEqual({ href: "/b", "data-hamur-prefetch": "hover" })
    expect(await slot.prefetch()).toEqual({ type: "chunks" })
  })
})

describe("createLinkSlot external", () => {
  test("navigate loads the document and never calls the router", async () => {
    const assigned: string[] = []
    const calls: unknown[] = []
    const saved = Object.getOwnPropertyDescriptor(globalThis, "location")
    Object.defineProperty(globalThis, "location", {
      value: { assign: (url: string) => void assigned.push(url) },
      configurable: true,
      writable: true,
    })
    try {
      const slot = createLinkSlot({
        href: "/base/out",
        to: "/out",
        attrs: {},
        active: false,
        exact: false,
        pending: false,
        external: true,
        options: {},
        router: { navigate: async (to) => void calls.push(to), prefetch: async () => ({ type: "skipped" }) },
      })
      let prevented = false
      await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
      expect(prevented).toBe(true)
      expect(assigned).toEqual(["/base/out"])
      expect(calls).toEqual([])
    } finally {
      if (saved) Object.defineProperty(globalThis, "location", saved)
      else delete (globalThis as { location?: unknown }).location
    }
  })
})

describe("app.link defaults", () => {
  const app = (link: Record<string, unknown>) => ({ config: { link } }) as never

  test("linkDefaultsOf layers the built-in classes, app.link and defineLink's defaults, and skips an undefined key", () => {
    expect(linkDefaultsOf(undefined)).toEqual(LINK_DEFAULTS)
    expect(linkDefaultsOf({} as never)).toEqual(LINK_DEFAULTS)
    expect(
      linkDefaultsOf(app({ exactActiveClass: "on", prefetch: false }), {
        exactActiveClass: undefined,
        activeClass: "current",
      }),
    ).toEqual({ activeClass: "current", exactActiveClass: "on", pendingClass: "router-link-pending", prefetch: false })
    expect(linkDefaultsOf(app({ activeClass: "app" }), { activeClass: "own" }).activeClass).toBe("own")
  })

  test("a layer that sets prefetchOn without prefetch turns prefetch back on; otherwise prefetch is inherited", () => {
    expect(linkDefaultsOf(app({ prefetch: false }), { prefetchOn: "visibility" })).toMatchObject({
      prefetch: true,
      prefetchOn: "visibility",
    })
    expect(linkDefaultsOf(app({ prefetch: false }), { activeClass: "x" })).toMatchObject({ prefetch: false })
    expect(linkDefaultsOf(app({ prefetch: false, prefetchOn: "visibility" }), {})).toMatchObject({
      prefetch: false,
      prefetchOn: "visibility",
    })
    expect(linkDefaultsOf(app({ prefetchOn: "visibility" }), { prefetch: false })).toMatchObject({
      prefetch: false,
      prefetchOn: "visibility",
    })
  })

  test("linkPrefetchProps keeps the props of an element that sets either of them and uses the defaults otherwise", () => {
    expect(linkPrefetchProps({}, { prefetch: false, prefetchOn: "visibility" })).toEqual({
      prefetch: false,
      prefetchOn: "visibility",
    })
    expect(linkPrefetchProps({ prefetchOn: "interaction" }, { prefetch: false })).toEqual({
      prefetch: undefined,
      prefetchOn: "interaction",
    })
    expect(linkPrefetchProps({ prefetch: "hover" as never }, { prefetchOn: "visibility" })).toEqual({
      prefetch: undefined,
      prefetchOn: "visibility",
    })
    expect(linkPrefetchProps({ prefetch: true }, { prefetch: false })).toMatchObject({ prefetch: true })
  })

  test("app.link.prefetchOn render or tap reaches every link without the prop, and app.link.prefetchDelay its delay", () => {
    const defaults = linkDefaultsOf(app({ prefetchOn: "render", prefetchDelay: 40 }))
    expect(
      linkAttributes({ href: "/a", ...linkPrefetchProps({}, defaults), prefetchDelay: defaults.prefetchDelay }),
    ).toEqual({ href: "/a", "data-hamur-prefetch": "render", "data-hamur-prefetch-delay": "40" })
    expect(
      linkAttributes({ href: "/a", ...linkPrefetchProps({ prefetchOn: { tap: true } }, defaults) })[
        "data-hamur-prefetch"
      ],
    ).toBe("tap")
    expect(
      linkAttributes({
        href: "/a",
        ...linkPrefetchProps({}, linkDefaultsOf(app({ prefetch: false, prefetchOn: "tap" }))),
      })["data-hamur-prefetch"],
    ).toBe("none")
  })

  test("externalRelAttribute replaces the safe rel, false removes it, and a rel the app gave still wins", () => {
    expect(linkRel({ href: "https://x.dev", externalRelAttribute: "noreferrer" })).toBe("noreferrer")
    expect(linkRel({ href: "/a", target: "_blank", externalRelAttribute: false })).toBeUndefined()
    expect(linkRel({ href: "https://x.dev", rel: "nofollow", externalRelAttribute: "noreferrer" })).toBeUndefined()
    expect(
      linkRel({ href: "https://x.dev", rel: "nofollow", external: true, externalRelAttribute: "noreferrer" }),
    ).toBe("external nofollow")
    expect(linkRel({ href: "https://x.dev", external: true, externalRelAttribute: false })).toBe("external")
    expect(linkExtraAttributes({ href: "https://x.dev", externalRelAttribute: "noreferrer" })).toEqual({
      rel: "noreferrer",
    })
  })

  test("linkAttributes writes data-hamur-pending-class only for a class other than the default", () => {
    expect(linkAttributes({ href: "/a", pendingClass: LINK_DEFAULTS.pendingClass })).not.toHaveProperty(
      "data-hamur-pending-class",
    )
    expect(linkAttributes({ href: "/a", pendingClass: "busy" })).toMatchObject({ "data-hamur-pending-class": "busy" })
  })
})

describe("link resolvers", () => {
  const appContext = () => ({}) as AppContext
  const href = createHref(
    [
      { name: "about", path: "/about", children: [] },
      { name: "blog-slug", path: "/blog/:slug", children: [] },
    ],
    "/app/",
  )

  test("with no resolver, to and the props object come back as given", () => {
    const props = { locale: "fr", class: "x" }
    const location = { name: "about" }
    expect(resolveLinkTarget(appContext(), "/about", props, href)).toEqual({ to: "/about", props })
    expect(resolveLinkTarget(appContext(), "/about", props, href).props).toBe(props)
    expect(resolveLinkTarget(null, location, props, href).to).toBe(location)
    expect(resolveLinkTarget(undefined, "/about", props).to).toBe("/about")
  })

  test("resolvers run in registration order on the app path, each given the props", () => {
    const app = appContext()
    const seen: unknown[] = []
    addLinkResolver(app, { resolve: (to, props) => (seen.push(["first", to, props.tone]), "/a" + to) })
    addLinkResolver(app, { resolve: (to, props) => (seen.push(["second", to, props.tone]), to + "?b=1") })
    expect(resolveLinkTarget(app, "/about", { tone: "dark" }, href).to).toBe("/a/about?b=1")
    expect(seen).toEqual([
      ["first", "/about", "dark"],
      ["second", "/a/about", "dark"],
    ])
  })

  test("the returned function removes its resolver, and the path is unchanged once none is left", () => {
    const app = appContext()
    const remove = addLinkResolver(app, { resolve: (to) => "/x" + to })
    const other = addLinkResolver(app, { resolve: (to) => to + "/y" })
    expect(resolveLinkTarget(app, "/about", {}).to).toBe("/x/about/y")
    remove()
    remove()
    expect(resolveLinkTarget(app, "/about", {}).to).toBe("/about/y")
    other()
    expect(resolveLinkTarget(app, "/about", {}).to).toBe("/about")
  })

  test("resolvers belong to one app", () => {
    const app = appContext()
    addLinkResolver(app, { resolve: () => "/mine" })
    expect(resolveLinkTarget(app, "/about", {}).to).toBe("/mine")
    expect(resolveLinkTarget(appContext(), "/about", {}).to).toBe("/about")
  })

  test("the props a resolver names are left out of the props, the given object untouched; others stay", () => {
    const app = appContext()
    addLinkResolver(app, {
      props: ["locale"],
      resolve: (to, { locale }) => (locale === false ? to : "/" + String(locale) + to),
    })
    const props: Record<string, unknown> = { locale: "fr", class: "nav" }
    const resolved = resolveLinkTarget(app, "/about", props, href)
    expect(resolved).toEqual({ to: "/fr/about", props: { class: "nav" } })
    expect(props).toEqual({ locale: "fr", class: "nav" })
    expect(resolveLinkTarget(app, "/about", { locale: false } as Record<string, unknown>).props).toEqual({})
    const plain = { class: "nav" }
    expect(resolveLinkTarget(app, "/about", plain).props).toBe(plain)
  })

  test("props are copied without calling a getter of a prop no resolver owns", () => {
    const app = appContext()
    addLinkResolver(app, { props: ["locale"], resolve: (to) => to })
    let reads = 0
    const props = Object.defineProperties(
      {},
      {
        locale: { enumerable: true, get: () => "fr" },
        children: { enumerable: true, get: () => ++reads },
      },
    )
    const rest = resolveLinkTarget(app, "/about", props).props as { children?: number; locale?: string }
    expect(reads).toBe(0)
    expect("locale" in rest).toBe(false)
    expect(rest.children).toBe(1)
  })

  test("a named location is turned into its unbased app path through the href's route table first", () => {
    const app = appContext()
    const given: string[] = []
    addLinkResolver(app, { resolve: (to) => (given.push(to), "/fr" + to) })
    expect(
      resolveLinkTarget(app, { name: "blog-slug", params: { slug: "a b" }, query: { q: "1" }, hash: "top" }, {}, href)
        .to,
    ).toBe("/fr/blog/a%20b?q=1#top")
    expect(given).toEqual(["/blog/a%20b?q=1#top"])
    const location = { name: "about" }
    expect(resolveLinkTarget(app, location, {}, (to: string) => to).to).toBe(location)
    expect(() => resolveLinkTarget(app, { name: "nope" }, {}, href)).toThrow(
      diagnostic("HAMUR_E3040", 'No route named "nope"'),
    )
  })

  test("an external link, a URL, //host, /\\host and a relative path are never passed, but owned props are still left out", () => {
    const app = appContext()
    const given: string[] = []
    addLinkResolver(app, { props: ["locale"], resolve: (to) => (given.push(to), "/fr" + to) })
    for (const to of [
      "https://x.test/about",
      "//x.test/about",
      "/\\x.test",
      "about",
      "?page=2",
      "#top",
      "mailto:a@b.c",
    ])
      expect(resolveLinkTarget(app, to, {}).to).toBe(to)
    expect(resolveLinkTarget(app, "/about", { locale: "ar" } as Record<string, unknown>, href, true)).toEqual({
      to: "/about",
      props: {},
    })
    const location = { name: "about" }
    expect(resolveLinkTarget(app, location, {}, href, true).to).toBe(location)
    expect(given).toEqual([])
  })

  test("a resolver that returns a URL ends the chain: later resolvers are given app paths only", () => {
    const app = appContext()
    const later: string[] = []
    addLinkResolver(app, { resolve: (to) => "https://example.fr" + to })
    addLinkResolver(app, { resolve: (to) => (later.push(to), to) })
    expect(resolveLinkTarget(app, "/about", {}).to).toBe("https://example.fr/about")
    expect(later).toEqual([])
  })

  test("the resolved path goes through the context's href, which adds the base", () => {
    const app = appContext()
    addLinkResolver(app, { resolve: (to) => "/fr" + to })
    expect(href(resolveLinkTarget(app, "/about", {}, href).to)).toBe("/app/fr/about")
  })
})

async function removedLinkLines(dev: boolean): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-link-"))
  try {
    const entry = join(dir, "entry.ts")
    await Bun.write(
      entry,
      [
        `import { warnRemovedLinkProps } from ${JSON.stringify(join(import.meta.dir, "link.ts"))};`,
        `warnRemovedLinkProps({ to: "/a", href: "/b", noPrefetch: true, prefetch: "hover" });`,
        `warnRemovedLinkProps({ to: "/a", href: "/b", noPrefetch: true, prefetch: "visible" });`,
        `warnRemovedLinkProps({ to: "/a", prefetch: false });`,
      ].join("\n"),
    )
    const output = await Bun.build({
      entrypoints: [entry],
      outdir: join(dir, "out"),
      target: "bun",
      define: { "import.meta.deprecations": String(dev) },
    })
    expect(output.success).toBe(true)
    const run = Bun.spawnSync([process.execPath, output.outputs[0]!.path])
    return run.stderr.toString().split("\n").filter(Boolean)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("HAMUR_W3010: href, noPrefetch and a string prefetch each warn once per process in dev and never in production", async () => {
  expect(await removedLinkLines(true)).toEqual([
    "[hamur] HAMUR_W3010 Link received href; write to; see https://server.hamur.dev/errors/HAMUR_W3010",
    "[hamur] HAMUR_W3010 Link received noPrefetch; write prefetch={false}; see https://server.hamur.dev/errors/HAMUR_W3010",
    '[hamur] HAMUR_W3010 Link received prefetch="hover"; write prefetch={false} or prefetchOn; see https://server.hamur.dev/errors/HAMUR_W3010',
  ])
  expect(await removedLinkLines(false)).toEqual([])
})

test("links reuse only a match's pattern as the route changes", () => {
  const match = record("docs", "/docs/**:rest")
  const rest = ["a", "b"]
  const current = route("/alias", [match], { rest })
  expect(linkState("/docs/a/b", current).exact).toBe(true)
  rest.pop()
  expect(linkState("/docs/a/b", current).active).toBe(false)
  expect(linkState("/docs/a", current).exact).toBe(true)
  match.path = "/new/:rest"
  expect(linkState("/docs/a", current).active).toBe(false)
  expect(linkState("/new/a", current).exact).toBe(true)
  expect(resolveRelative("./edit", current, "route")).toBe("/new/a/edit")
})
