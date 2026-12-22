import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import * as adapterIndex from "./index.ts"
import { join } from "node:path"
import { createComponent } from "solid-js"
import type { Component } from "solid-js"
import { renderToString } from "@solidjs/web"
import type {
  AdapterIslandEntry,
  AdapterServerEntry,
  NavigationState,
  RenderContext,
  ResolvedRoute,
  Handler,
} from "hamur/adapter"
import { createError, isHamurError, withBase } from "hamur/app"
import { nameNavigateTo } from "../../hamur/src/app/island-navigate.ts"
import { stringify } from "../../hamur/src/shared/serialize.ts"
import { setIslandNavigateError } from "../../hamur/src/app/redirect.ts"
import { createFetch } from "hamur/server"
import { createAppContext as makeApp, createState as makeState } from "hamur/adapter"
import {
  asyncDataKey,
  createAsyncData,
  createHead,
  cspHash,
  fetchKey,
  locationHref,
  setNavigateTarget,
} from "hamur/adapter"
import type { AppContext } from "hamur/app"
import adapter from "./adapter.ts"
import { pendingRuns } from "hamur/adapter"
import { useAsyncData, useCookie, useLazyAsyncData } from "./index.ts"
import type { LinkProps } from "./index.ts"
import { compileSolid, serverPortal } from "./plugin.ts"

Bun.plugin({
  name: "hamur-solid-test",
  setup(build) {
    build.onLoad({ filter: /adapter-solid[\\/]src[\\/]test[\\/].*\.tsx$/ }, async ({ path }) => ({
      contents: await compileSolid(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
  },
})

const load = async (name: string) => (await import(`./test/${name}.tsx`)).default as Component<any>
const { render } = await import("./runtime/server.ts")
const { Await, Navigate, navigateTo, useDeferred } = await import("./index.ts")
const Page = await load("Page")
const Layout = await load("Layout")
const RouteInfo = await load("RouteInfo")
const Links = await load("Links")
const TransitionLinks = await load("TransitionLinks")
const FormCase = await load("FormCase")
const ActionCase = await load("ActionCase")
const ActionResultCase = await load("ActionResultCase")
const HandlerForm = await load("HandlerForm")
const { probe: actionProbe } = await import("./test/ActionCase.tsx")
const StatusCase = await load("StatusCase")
const FormHelpers = await load("FormHelpers")
const Revalidation = await load("Revalidation")
const Pending = await load("Pending")
const NavigationPhase = await load("NavigationPhase")
const { probe: revalidationProbe } = await import("./test/Revalidation.tsx")
const Cookie = await load("Cookie")
const ActiveLinks = await load("ActiveLinks")
const RelativeLinks = await load("RelativeLinks")
const RuntimeConfig = await load("RuntimeConfig")
const BasedLinks = await load("BasedLinks")
const NamedLink = await load("NamedLink")
const SchemeLinks = await load("SchemeLinks")
const LinkStatusLinks = await load("LinkStatusLinks")
const LinkOptions = await load("LinkOptions")
const LinkSlotCase = await load("LinkSlotCase")
const LinkChildOnce = await load("LinkChildOnce")
const LinkDefaults = await load("LinkDefaults")
const UseLinkCase = await load("UseLinkCase")
const { probe: useLinkProbe } = await import("./test/UseLinkCase.tsx")
const { built: linkChildBuilt } = await import("./test/LinkChildOnce.tsx")
const { probe: linkSlotProbe } = await import("./test/LinkSlotCase.tsx")
const Client = await load("Client")
const Bare = await load("Bare")
const Async = await load("Async")
const Fetched = await load("Fetched")
const HeadAsync = await load("HeadAsync")
const HeadServer = await load("HeadServer")
const HeadComponents = await load("HeadComponents")
const Boundaries = await load("Boundaries")
const BoundaryView = await load("BoundaryView")
const Fatal = await load("Fatal")
const Broken = await load("Broken")
const Missing = await load("Missing")
const LateResource = await load("LateResource")
const LateRejection = await load("LateRejection")
const Teleports = await load("Teleports")
const PortalWaits = await load("PortalWaits")
const HandlerCase = await load("HandlerCase")
const TimeCase = await load("TimeCase")
const { Extra: TimeExtra } = await import("./test/TimeCase.tsx")
const LoadingCase = await load("LoadingCase")
const { Probe: LoadingProbe } = await import("./test/LoadingCase.tsx")

const NAMED_ROUTES = [
  { name: "blog-slug", path: "/blog/:slug", children: [] },
  { name: "users-id", path: "/users/:id", children: [] },
]

function route(overrides: Partial<ResolvedRoute> = {}): ResolvedRoute {
  return {
    name: "index",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
    ...overrides,
  }
}

function context(
  components: RenderContext["tree"]["components"],
  overrides: Partial<RenderContext> = {},
): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: route(),
    tree: { components },
    payload: {},
    head: {} as unknown as RenderContext["head"],
    app: {} as unknown as RenderContext["app"],
    stream: false,
    baseURL: "/",
    href: (to) =>
      typeof to === "string"
        ? withBase(to, overrides.baseURL ?? "/")
        : locationHref(NAMED_ROUTES, to, overrides.baseURL ?? "/"),
    ...overrides,
  }
}

async function text(body: string | ReadableStream<Uint8Array>) {
  return typeof body === "string" ? body : new Response(body).text()
}

async function html(components: RenderContext["tree"]["components"], overrides: Partial<RenderContext> = {}) {
  const { body } = await render(context(components, overrides))
  return (await text(body))
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/\s+>/g, ">")
    .replace(/<!--[\s\S]*?-->/g, "")
}

describe("csp", () => {
  test("on a hash document the hydration script's hash joins ctx.scriptHashes and no nonce is written", async () => {
    const scriptHashes: string[] = []
    const result = await render(context([{ id: "index", component: Page }], { scriptHashes }))
    const hydration = result.head!.match(/^<script>([\s\S]*?)<\/script>/)![1]!
    expect(hydration).toContain("_$HY")
    expect(`${result.head}${await text(result.body)}`).not.toContain("nonce")
    expect(scriptHashes).toEqual([await cspHash(hydration)])
  })
})

describe("adapter", () => {
  test("describes solid", () => {
    expect(adapter.name).toBe("solid")
    expect(adapter.extensions).toEqual([".tsx", ".jsx"])
    expect(adapter.jsx).toBeUndefined()
    expect(adapter.peers).toEqual([
      "solid-js",
      "@solidjs/web",
      "@solidjs/babel-plugin",
      "@babel/core",
      "@babel/preset-typescript",
    ])
  })

  test("builds one transform per target; plugins checks the Solid major and adds none", () => {
    expect(
      adapter.plugins?.({ target: "client", dev: false, hmr: false, rootDir: import.meta.dir, buildDir: "/.hamur" }),
    ).toEqual([])
    expect(
      adapter
        .transforms?.({ target: "client", dev: false, hmr: false, rootDir: "/", buildDir: "/.hamur" })
        .map((p) => p.name),
    ).toEqual(["hamur-solid-client"])
    expect(
      adapter
        .transforms?.({ target: "server", dev: false, hmr: false, rootDir: "/", buildDir: "/.hamur" })
        .map((p) => p.name),
    ).toEqual(["hamur-solid-server"])
  })
})

describe("render", () => {
  test("returns a string when not streaming", async () => {
    const result = await render(context([{ id: "index", component: Page }]))
    expect(typeof result.body).toBe("string")
    expect(await html([{ id: "index", component: Page }])).toBe("<h1>Hello</h1>")
  })

  test("returns a stream when streaming", async () => {
    const result = await render(context([{ id: "index", component: Page }], { stream: true }))
    expect(result.body).toBeInstanceOf(ReadableStream)
    expect(await html([{ id: "index", component: Page }], { stream: true })).toBe("<h1>Hello</h1>")
  })

  test("returns the hydration script for the head", async () => {
    expect((await render(context([{ id: "index", component: Page }]))).head).toContain("_$HY")
  })

  test("nests layouts around pages with children and passes props", async () => {
    expect(
      await html([
        { id: "layout", component: Layout, props: { title: "Docs" } },
        { id: "index", component: Page },
      ]),
    ).toBe("<main><h2>Docs</h2><h1>Hello</h1></main>")
  })

  test("useRoute reads the route of the render context", async () => {
    expect(
      await html([{ id: "blog", component: RouteInfo }], {
        route: route({ name: "blog-slug", path: "/blog/hi", params: { slug: "hi" } }),
      }),
    ).toBe("<p>blog-slug /blog/hi hi</p>")
  })

  test("useRoute outside a Hamur app throws", () => {
    expect(() => renderToString(() => createComponent(Bare, {}))).toThrow(
      "HAMUR_E4302 useRoute() must be used inside a Hamur app",
    )
  })
})

describe("serialized errors", () => {
  test("a resource that rejects after the shell is serialized as the masked error, without its message, data, cause, code or stack", async () => {
    const app = {
      maskError: (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 })),
    } as unknown as AppContext
    const { body } = await render(context([{ id: "p", component: LateResource }], { app, stream: true }))
    const output = await text(body)
    expect(output).toContain("Internal Server Error")
    for (const secret of ["late-secret", "late-table", "late-cause", "LATE_CODE", "503", "sourceURL", import.meta.dir])
      expect(output).not.toContain(secret)
  })
})

describe("nonce", () => {
  test("every script Solid writes carries the nonce, buffered and streamed", async () => {
    for (const stream of [false, true]) {
      const result = await render(context([{ id: "p", component: LateResource }], { nonce: "n0nce", stream }))
      const scripts = `${result.head}${await text(result.body)}`.match(/<script\b[^>]*>/g) ?? []
      expect(scripts.length).toBeGreaterThan(stream ? 1 : 0)
      for (const script of scripts) expect(script).toContain('nonce="n0nce"')
    }
  })
})

describe("ErrorBoundary", () => {
  test("a resource that rejects after the shell reaches the streamed HTML only as the masked error", async () => {
    const app = {
      maskError: (error: unknown) =>
        isHamurError(error) ? error : createError({ status: (error as { status?: number }).status ?? 500 }),
    } as unknown as AppContext
    const { body } = await render(context([{ id: "p", component: LateRejection }], { app, stream: true }))
    const output = await text(body)
    expect(output).toContain("Service Unavailable")
    for (const secret of [
      "late-secret",
      "late-table",
      "late-cause",
      "LATE_CODE",
      "sourceURL",
      "node_modules",
      import.meta.dir,
    ])
      expect(output).not.toContain(secret)
  })

  test("with the app's maskError the fallback and the hydration data carry the masked error, and an app's HamurError as thrown", async () => {
    const seen: unknown[] = []
    const app = {
      maskError: (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 })),
    } as unknown as AppContext
    const { body } = await render(context([{ id: "p", component: Boundaries, props: { seen } }], { app }))
    const output = await text(body)
    expect(output.replace(/<!--[\s\S]*?-->/g, "")).toContain("Caught: Internal Server Error")
    expect(output).toContain("teapot")
    expect(output).not.toContain("kaboom")
    expect(output).not.toContain(import.meta.dir)
    expect(seen).toHaveLength(2)
    expect(seen.every((error) => error instanceof Error)).toBe(true)
  })
})

const objectCookies = () => {
  const writes: Array<[string, string | undefined]> = []
  const cookies = {
    get: (name: string) => (name === "prefs" ? '{"theme":"dark"}' : undefined),
    set: (name: string, value: string | undefined) => void writes.push([name, value]),
    subscribe: () => () => {},
  }
  return { writes, app: { cookies } as never }
}

type CookieEqual<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
describe("useCookie with objects", () => {
  test("an object cookie and a default render on the server", async () => {
    const { app } = objectCookies()
    expect(await html([{ id: "p", component: Cookie }], { app })).toBe("<p>dark 0</p>")
  })

  test("the value is T | undefined without default and T with it", () => {
    const typed = () => {
      const plain = useCookie<{ n: number }>("a")[0]()
      const withDefault = useCookie<{ n: number }>("a", { default: () => ({ n: 0 }) })[0]()
      const raw = useCookie("a")[0]()
      const a: CookieEqual<typeof plain, { n: number } | undefined> = true
      const b: CookieEqual<typeof withDefault, { n: number }> = true
      const c: CookieEqual<typeof raw, string | undefined> = true
      return [a, b, c]
    }
    expect(typeof typed).toBe("function")
  })
})

describe("useRuntimeConfig", () => {
  test("returns the public config and the app part", async () => {
    const app = {
      config: { public: { site: "x" }, runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_hamur/" } },
    } as never
    expect(await html([{ id: "p", component: RuntimeConfig }], { app })).toBe("<p>x /base/ /_hamur/</p>")
  })
})

describe("Link", () => {
  test("renders plain anchors with prefetch data attributes", async () => {
    expect(await html([{ id: "p", component: Links }])).toBe(
      '<a href="/about" data-hamur-prefetch="hover visible tap">About</a><a href="/a" data-hamur-prefetch="visible" data-hamur-replace>A</a><a href="/b" data-hamur-prefetch="none" class="nav">B</a><a href="/c" data-hamur-prefetch="hover visible">C</a><a href="/d" data-hamur-prefetch="none">D</a>',
    )
  })

  test("the removed Link props fail tsc", () => {
    // @ts-expect-error prefetch is a boolean; write prefetchOn
    const text: LinkProps = { to: "/a", prefetch: "hover" }
    // @ts-expect-error href is removed; write to
    const aliased: LinkProps = { to: "/a", href: "/b" }
    // @ts-expect-error noPrefetch is removed; write prefetch={false}
    const quiet: LinkProps = { to: "/a", noPrefetch: true }
    // @ts-expect-error to is required, href is no alias of it
    const missing: LinkProps = { href: "/a" }
    expect([text.to, aliased.to, quiet.to]).toEqual(["/a", "/a", "/a"])
    expect(missing).toBeDefined()
  })

  test("viewTransition renders data-hamur-view-transition", async () => {
    const anchors = (await html([{ id: "p", component: TransitionLinks }])).split("<a ").slice(1)
    const valueOf = (anchor: string) =>
      anchor.match(/data-hamur-view-transition(?:="([^"]*)")?/)?.[1] ??
      (anchor.includes("data-hamur-view-transition") ? "" : null)
    expect(anchors.map(valueOf)).toEqual(["", "slide fast", "false", null])
  })

  test("a Link with the default pendingClass writes no data-hamur-pending-class", async () => {
    const anchors = (await html([{ id: "p", component: Links }])).split("<a ").slice(1)
    expect(anchors.map((anchor) => anchor.match(/data-hamur-pending-class="([^"]*)"/)?.[1])).toEqual(
      Array(5).fill(undefined),
    )
  })

  test("useLinkStatus is { pending } with an accessor: true in the Link the navigation is going to, false in another and outside any Link", async () => {
    const navigator = {
      get: (): NavigationState => ({ state: "loading", pending: false, to: "/a" }),
      subscribe: () => () => {},
    }
    const statuses = (markup: string) =>
      [...markup.replace(/<!--.*?-->/g, "").matchAll(/<i>([^<]*)<\/i>/g)].map((match) => match[1])
    expect(
      statuses(await html([{ id: "p", component: LinkStatusLinks }], { navigator } as Partial<RenderContext>)),
    ).toEqual(["pending true", "pending false", "pending false"])
    expect(statuses(await html([{ id: "p", component: LinkStatusLinks }]))).toEqual([
      "pending false",
      "pending false",
      "pending false",
    ])
  })

  test("external, rel, prefetchedClass and scroll render their attributes and nothing by default", async () => {
    const anchors = (await html([{ id: "p", component: LinkOptions }])).split("<a ").slice(1)
    const attribute = (anchor: string, name: string) => anchor.match(new RegExp(` ?${name}="([^"]*)"`))?.[1] ?? null
    expect(anchors[0]).toBe('href="/a" data-hamur-prefetch="false" rel="external">E</a>')
    expect(attribute(anchors[1]!, "rel")).toBe("noopener noreferrer")
    expect(attribute(anchors[2]!, "rel")).toBe("noopener noreferrer")
    expect(attribute(anchors[3]!, "rel")).toBe("nofollow")
    expect(attribute(anchors[4]!, "rel")).toBeNull()
    expect(attribute(anchors[5]!, "href")).toBe("/h")
    expect(anchors[6]!.trim()).toBe('href="/t" data-hamur-prefetch="hover visible tap">T</a>')
    expect(anchors[7]).toBe(
      'href="/p" data-hamur-prefetch="hover visible tap" data-hamur-prefetched-class="ready" data-hamur-scroll="false">P</a>',
    )
    expect(anchors[8]).toBe('href="/q" data-hamur-prefetch="hover visible tap">Q</a>')
  })

  test("an element child of a Link is built once, not once to look at it and once to render it", async () => {
    linkChildBuilt.count = 0
    expect(await html([{ id: "p", component: LinkChildOnce }])).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap"><i>child</i></a>',
    )
    expect(linkChildBuilt.count).toBe(1)
  })

  test("app.trailingSlash: always gives the href the slash form", async () => {
    expect(
      hrefsOf(await html([{ id: "p", component: Links }], { href: (to) => `${typeof to === "string" ? to : "/"}/` })),
    ).toEqual(["/about/", "/a/", "/b/", "/c/", "/d/"])
  })

  test("a function child gets the LinkSlot and renders only what it returns; a button navigates", async () => {
    const calls: unknown[][] = []
    const markup = await html([{ id: "p", component: LinkSlotCase }], {
      baseURL: "/base/",
      navigator: recordingNavigator(calls),
      route: route({ path: "/b", matched: [{ name: "b", path: "/b", meta: {} }] }),
    } as Partial<RenderContext>)
    expect(markup).toBe("<button>Go</button>")
    const slot = linkSlotProbe.slot!
    expect(slot).toMatchObject({ href: "/base/b", active: true, exact: true, pending: false })
    expect(slot.attrs).toEqual({
      "aria-current": "page",
      href: "/base/b",
      "data-hamur-prefetch": "hover visible tap",
      "data-hamur-replace": "",
      "data-hamur-scroll": "false",
    })
    let prevented = false
    await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
    expect(prevented).toBe(true)
    expect(calls).toEqual([["navigate", "/base/b", { replace: true, scroll: false }]])
    await slot.prefetch()
    expect(calls.at(-1)).toEqual(["prefetch", "/base/b"])
  })

  describe("app.link, defineLink and useLink", () => {
    const here = { route: route({ path: "/about", matched: [{ name: "about", path: "/about", meta: {} }] }) }
    const withApp = (link: Record<string, unknown>, overrides: Partial<RenderContext> = {}) => ({
      app: { config: { link } } as never,
      ...overrides,
    })
    const anchors = async (overrides: Partial<RenderContext>) =>
      (await html([{ id: "p", component: LinkDefaults }], overrides)).split("<a ").slice(1)

    test('app.link.exactActiveClass: on renders class="on" on the exact-active link, and the other defaults stay', async () => {
      expect((await anchors({ ...here, ...withApp({ exactActiveClass: "on" }) }))[0]).toContain(
        'class="router-link-active on',
      )
      expect((await anchors(here))[0]).toContain('class="router-link-active router-link-exact-active')
    })

    test("a Link with no app.link renders what it rendered before", async () => {
      expect((await anchors(withApp({})))[0]).toBe('href="/about" data-hamur-prefetch="hover visible tap">A</a>')
    })

    test("app.link.prefetchOn render and prefetchDelay reach every Link without the prop; a prop wins", async () => {
      const found = await anchors(withApp({ prefetchOn: "render", prefetchDelay: 50 }))
      expect(found[0]).toBe('href="/about" data-hamur-prefetch="render" data-hamur-prefetch-delay="50">A</a>')
      expect(found[5]).toContain('data-hamur-prefetch="tap"')
      expect(found[5]).not.toContain("data-hamur-prefetch-delay")
      expect((await anchors(withApp({})))[6]).toContain(
        'data-hamur-prefetch="hover tap" data-hamur-prefetch-delay="80"',
      )
    })

    test("app.link sets pendingClass, prefetch and externalRelAttribute; a prop wins", async () => {
      const found = await anchors(
        withApp({ pendingClass: "busy", prefetch: false, externalRelAttribute: "noreferrer" }),
      )
      expect(found[0]).toBe('href="/about" data-hamur-prefetch="none" data-hamur-pending-class="busy">A</a>')
      expect(found[3]).toContain('rel="noreferrer"')
      expect(found[4]).toContain('data-hamur-pending-class="mine"')
      expect((await anchors(withApp({ externalRelAttribute: false })))[3]).not.toContain("rel=")
    })

    test("defineLink sets defaults over app.link and a prop still wins", async () => {
      const found = await anchors({ ...here, ...withApp({ activeClass: "app", exactActiveClass: "on" }) })
      expect(found[1]).toContain('class="current on')
      expect(found[1]).toContain('data-hamur-prefetch="visible"')
      expect(found[2]).toContain('class="own on')
    })

    test("a MyButtonLink built on useLink gets aria-current and navigates without a document request", async () => {
      const calls: unknown[][] = []
      const markup = await html([{ id: "p", component: UseLinkCase }], {
        ...here,
        navigator: recordingNavigator(calls),
      } as Partial<RenderContext>)
      expect(markup).toBe(
        '<a aria-current="page" href="/about" data-hamur-prefetch="hover visible tap" data-hamur-replace>Go</a>',
      )
      const slot = useLinkProbe.slot!
      expect(slot).toMatchObject({ href: "/about", active: true, exact: true, pending: false })
      let prevented = false
      await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
      expect(prevented).toBe(true)
      expect(calls).toEqual([["navigate", "/about", { replace: true }]])
    })
  })

  test('a javascript: target renders href="#" and a mailto: target is kept', async () => {
    expect(await html([{ id: "p", component: SchemeLinks }])).toBe(
      '<a href="#" data-hamur-prefetch="hover visible tap">X</a><a href="mailto:a@b.c" data-hamur-prefetch="hover visible tap">M</a>',
    )
  })
})

describe("Form", () => {
  const form = (props: Record<string, unknown>, overrides: Partial<RenderContext> = {}) =>
    html([{ id: "p", component: FormCase, props: { form: props } }], {
      route: route({ path: "/todos", fullPath: "/todos?q=1#top" }),
      ...overrides,
    })
  const attributes = (markup: string) =>
    Object.fromEntries(
      [...markup.match(/^<form([^>]*)>/)![1]!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((match) => [
        match[1]!.toLowerCase(),
        match[2] ?? "",
      ]),
    )

  test("toolname and tooldescription reach the <form> unchanged", async () => {
    expect(attributes(await form({ toolname: "search", tooldescription: "Search posts" }))).toMatchObject({
      toolname: "search",
      tooldescription: "Search posts",
    })
  })

  test("action={fn} posts to the page on screen with _fn=<id>, whatever method says, and :<instance> after the id", async () => {
    const fn = Object.assign(() => undefined, {
      id: "0123456789abcdef",
      url: "/_hamur/fn/0123456789abcdef",
      method: "POST",
    })
    expect(attributes(await form({ action: fn, method: "get" }))).toEqual({
      method: "post",
      action: "/todos?q=1&amp;_fn=0123456789abcdef",
      "data-hamur-form": "",
    })
    expect(attributes(await form({ action: fn, instance: 7 }, { baseURL: "/base/" }))).toMatchObject({
      action: "/base/todos?q=1&amp;_fn=0123456789abcdef:7",
    })
  })

  test("action={fn} on a GET handler throws the TypeError of functionFormAction", async () => {
    const read = Object.assign(() => undefined, {
      id: "r1",
      url: "/_hamur/fn/r1",
      method: "GET",
      label: "todos.ts#list",
    })
    await expect(form({ action: read })).rejects.toThrow(
      "Form posts through a POST handler in action={fn}, not the GET handler todos.ts#list",
    )
  })

  test("a post with a string action, or with none, is a TypeError that names the handler form", async () => {
    const message = 'Form posts through a POST handler in action={fn}, not method "post" without a handler'
    await expect(form({ method: "post" })).rejects.toThrow(message)
    await expect(form({ action: "/elsewhere", method: "post" })).rejects.toThrow(message)
  })

  test("renders a plain GET form to the page on screen, without its hash, and marks it for the navigator", async () => {
    const markup = await form({})
    expect(attributes(markup)).toEqual({ method: "get", action: "/todos?q=1", "data-hamur-form": "" })
    expect(markup).toContain('<input name="title"')
  })

  test("the default action and an app path get the base, a route location is already based", async () => {
    expect(attributes(await form({}, { baseURL: "/base/" }))).toMatchObject({
      method: "get",
      action: "/base/todos?q=1",
    })
    expect(attributes(await form({ action: "/other" }, { baseURL: "/base/" }))).toMatchObject({ action: "/base/other" })
    expect(attributes(await form({ action: { name: "blog-slug", params: { slug: "x" } } }))).toMatchObject({
      action: "/blog/x",
    })
  })

  test("scroll, keepFocus and viewTransition become the attributes Link writes", async () => {
    expect(
      attributes(await form({ scroll: false, keepFocus: true, viewTransition: { types: ["slide"] } })),
    ).toMatchObject({
      "data-hamur-scroll": "false",
      "data-hamur-keepfocus": "",
      "data-hamur-view-transition": "slide",
    })
    expect(Object.keys(attributes(await form({ scroll: true, keepFocus: false })))).toEqual(
      expect.not.arrayContaining(["data-hamur-scroll", "data-hamur-keepfocus", "data-hamur-view-transition"]),
    )
    expect(attributes(await form({ viewTransition: false }))).toMatchObject({ "data-hamur-view-transition": "false" })
  })

  test("encType, replace, reset, reloadDocument, refresh and restore become the attributes the navigator reads", async () => {
    expect(
      attributes(
        await form({
          encType: "multipart/form-data",
          replace: true,
          reset: true,
          reloadDocument: true,
          refresh: false,
          restore: false,
        }),
      ),
    ).toEqual({
      method: "get",
      action: "/todos?q=1",
      enctype: "multipart/form-data",
      "data-hamur-form": "",
      "data-hamur-replace": "",
      "data-hamur-reset": "",
      "data-hamur-reload": "",
      "data-hamur-refresh": "false",
      "data-hamur-restore": "false",
    })
    expect(Object.keys(attributes(await form({ refresh: true, restore: true })))).toEqual(
      expect.not.arrayContaining(["data-hamur-refresh", "data-hamur-restore"]),
    )
  })

  test("other attributes go to the form", async () => {
    const own = attributes(await form({ class: "todo", id: "f" }))
    expect([own.class?.trim(), own.id]).toEqual(["todo", "f"])
  })
})

describe("the router refresh", () => {
  test("on the server useRouter().refresh() resolves and revalidation and useNavigation are idle", async () => {
    expect(await html([{ id: "p", component: Revalidation }])).toBe("<p>idle idle</p>")
    expect(await revalidationProbe.router!.refresh()).toBeUndefined()
  })

  test("with a navigator refresh() calls it and revalidation reads its state when accessed", async () => {
    const calls: string[] = []
    let state: NavigationState = { state: "idle", revalidation: "loading", pending: false }
    const navigator = { get: () => state, subscribe: () => () => {}, refresh: async () => void calls.push("refresh") }
    expect(await html([{ id: "p", component: Revalidation }], { navigator } as Partial<RenderContext>)).toBe(
      "<p>loading loading</p>",
    )
    await revalidationProbe.router!.refresh()
    expect(calls).toEqual(["refresh"])
    state = { state: "idle", pending: false }
    expect(revalidationProbe.router!.revalidation).toBe("idle")
  })
})

describe("useNavigation pending", () => {
  test("exposes pending from the navigator state, false when there is no navigator", async () => {
    const navigator = (pending: boolean) => ({
      get: (): NavigationState => ({ state: "loading", pending }),
      subscribe: () => () => {},
    })
    expect(
      await html([{ id: "p", component: Pending }], { navigator: navigator(true) } as Partial<RenderContext>),
    ).toBe("<p>loading true</p>")
    expect(
      await html([{ id: "p", component: Pending }], { navigator: navigator(false) } as Partial<RenderContext>),
    ).toBe("<p>loading false</p>")
    expect(await html([{ id: "p", component: Pending }])).toBe("<p>idle false</p>")
  })

  test("reading pending counts as a read on the navigator's state; reading state alone does not", async () => {
    const seen = { read: false }
    const state = Object.defineProperty({ state: "loading" } as NavigationState, "pending", {
      enumerable: true,
      get() {
        seen.read = true
        return true
      },
    })
    const at = { navigator: { get: () => state, subscribe: () => () => {} } } as Partial<RenderContext>
    expect(await html([{ id: "p", component: NavigationPhase }], at)).toBe("<p>loading</p>")
    expect(seen.read).toBe(false)
    expect(await html([{ id: "p", component: Pending }], at)).toBe("<p>loading true</p>")
    expect(seen.read).toBe(true)
  })
})

const at = (path: string, matched: ResolvedRoute["matched"], query: ResolvedRoute["query"] = {}) =>
  html([{ id: "p", component: ActiveLinks }], { route: route({ path, matched, query }) })

describe("useAction and useFormStatus", () => {
  const sent: unknown[] = []
  const add = Object.assign(
    async (input: string, init?: { signal?: AbortSignal }) => (
      sent.push([input, init?.signal instanceof AbortSignal]),
      `added ${input}`
    ),
    { id: "x", url: "/_hamur/fn/x", method: "POST" as const },
  ) as unknown as Handler<string, string>

  test("a value, a fail() and an error of a handler post are state, failure and error, for the function and instance it was for", async () => {
    const save = Object.assign(async (input: string) => `saved ${input}`, {
      id: "save",
      url: "/_hamur/fn/save",
      method: "POST" as const,
    }) as unknown as Handler<string, string>
    const body = async (handlerState: unknown, instance?: string) =>
      (
        await html([{ id: "p", component: ActionResultCase, props: { fn: save, instance } }], {
          payload: { handlerState },
        })
      ).replaceAll("&quot;", '"')
    expect(await body({ id: "save", value: "saved a" })).toBe('<p>{"state":"saved a","failure":null,"error":null}</p>')
    expect(await body({ id: "save", failure: { status: 422, data: { reason: "no" } } })).toContain(
      '"failure":{"status":422,"data":{"reason":"no"}}',
    )
    expect(await body({ id: "save", error: { status: 500, message: "boom" } })).toContain('"error":"boom"')
    expect(await body({ id: "other", value: "x" })).toContain('"state":null')
    expect(await body({ id: "save", instance: "7", value: "x" })).toContain('"state":null')
    expect(await body({ id: "save", value: "x" }, "7")).toContain('"state":null')
    expect(await body({ id: "save", instance: "7", value: "x" }, "7")).toContain('"state":"x"')
  })

  test("useAction renders its initial state, not pending, with no error", async () => {
    expect(await html([{ id: "p", component: ActionCase, props: { fn: add } }])).toBe("<p>none false undefined</p>")
  })

  test("run calls the function with the input and an abort signal, then refreshes the route's loaders unless refresh is false", async () => {
    const calls: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => void calls.push("refresh"),
    }
    sent.length = 0
    await html([{ id: "p", component: ActionCase, props: { fn: add } }], { navigator } as Partial<RenderContext>)
    expect(await actionProbe.action!.run("a")).toBe("added a")
    expect(sent).toEqual([["a", true]])
    expect(calls).toEqual(["refresh"])
    await html([{ id: "p", component: ActionCase, props: { fn: add, refresh: false } }], {
      navigator,
    } as Partial<RenderContext>)
    await actionProbe.action!.run("b")
    expect(calls).toEqual(["refresh"])
  })

  test("refresh false refreshes nothing, a GET handler refreshes only when asked, and run settles after the refresh", async () => {
    const log: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => (log.push("refresh"), await Bun.sleep(5), void log.push("refreshed")),
    }
    const read = Object.assign(async (input: string) => (log.push(`call ${input}`), `read ${input}`), {
      id: "r",
      url: "/_hamur/fn/r",
      method: "GET" as const,
    }) as unknown as Handler<string, string>
    const using = (fn: Handler<string, string>, options: { refresh?: boolean }) =>
      html([{ id: "p", component: ActionCase, props: { fn, ...options } }], { navigator } as Partial<RenderContext>)
    const result = () => actionProbe.action!
    await using(add, {})
    await result().run("a")
    expect(log).toEqual(["refresh", "refreshed"])
    log.length = 0
    await using(add, { refresh: false })
    await result().run("b")
    expect(log).toEqual([])
    await using(read, {})
    await result().run("c")
    expect(log).toEqual(["call c"])
    log.length = 0
    await using(read, { refresh: true })
    await result().run("d")
    expect(log).toEqual(["call d", "refresh", "refreshed"])
  })

  test("useFormStatus is idle inside a Form and outside one on the server, and the Form marks no data-pending", async () => {
    const inside = await html([{ id: "p", component: StatusCase, props: { inside: true } }])
    expect(inside).toContain("<i>false null null</i>")
    expect(inside).not.toContain("data-pending")
    expect(await html([{ id: "p", component: StatusCase, props: { inside: false } }])).toBe("<i>false null null</i>")
  })
})

describe("useForm", () => {
  const signup = Object.assign(async () => undefined, {
    id: "signup",
    url: "/_hamur/fn/signup",
    method: "POST" as const,
  }) as unknown as Handler<{ email: string }, void>
  const failed = {
    handlerState: {
      id: "signup",
      error: {
        status: 400,
        message: "Invalid",
        data: { issues: [{ path: ["email"], message: "Email is invalid" }], values: { email: "kept" } },
      },
    },
  }
  const inputOf = (markup: string) =>
    Object.fromEntries(
      [...markup.match(/<input([^>]*)>/)![1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
    )

  test("after a failed post the field carries aria-invalid and the posted value", async () => {
    const markup = await html([{ id: "signup", component: FormHelpers, props: { fn: signup } }], { payload: failed })
    expect(inputOf(markup)).toEqual({ name: "email", type: "email", value: "kept", "aria-invalid": "true" })
    expect(markup).toContain("<i>false 1</i>")
  })

  test("a page with no result renders plain fields", async () => {
    const markup = await html([{ id: "signup", component: FormHelpers, props: { fn: signup } }])
    expect(inputOf(markup)).toEqual({ name: "email", type: "email" })
    expect(markup).toContain("<i>false 0</i>")
  })
})

describe("Link active state", () => {
  const record = (name: string, path: string) => ({ name, path, meta: {} })
  const tag = (markup: string, href: string) => markup.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`))?.[0] ?? ""

  test("an exact-active link gets both classes after the user's class, and aria-current", async () => {
    const markup = await at("/about", [record("about", "/about")])
    expect(tag(markup, "/about")).toMatch(/class="nav router-link-active router-link-exact-active ?"/)
    expect(tag(markup, "/about")).toContain('aria-current="page"')
    for (const href of ["/", "/nested", "https://example.com/about"])
      expect(tag(markup, href)).not.toMatch(/router-link|aria-current/)
  })

  test("activeClass, exactActiveClass and ariaCurrentValue replace the defaults", async () => {
    const custom = tag(await at("/about", [record("about", "/about")], { c: "1" }), "/about\\?c=1")
    expect(custom).toMatch(/class="on here ?"/)
    expect(custom).toContain('aria-current="step"')
    expect(custom).not.toContain("router-link")
  })

  test("the exact-active state counts the query, and an aria-current of the caller wins", async () => {
    const markup = await at("/about", [record("about", "/about")], { c: "1" })
    expect(tag(markup, "/about")).toMatch(/router-link-active/)
    expect(tag(markup, "/about")).not.toMatch(/exact-active|aria-current/)
    expect(tag(markup, "/about\\?c=1")).toContain('aria-current="step"')
    expect(tag(markup, "/about\\?c=1#f")).toContain('aria-current="location"')
    expect(tag(markup, "/about\\?c=1#f")).not.toContain('aria-current="page"')
    expect(tag(markup, "/about\\?c=2")).toMatch(/router-link-active/)
    expect(tag(markup, "/about\\?c=2")).not.toMatch(/exact-active|aria-current/)
  })

  test("a nested parent is active only", async () => {
    const markup = await at("/nested/child", [record("nested", "/nested"), record("nested-child", "/nested/child")])
    expect(tag(markup, "/nested")).toMatch(/class="router-link-active ?"/)
    expect(tag(markup, "/nested")).not.toMatch(/exact-active|aria-current/)
    expect(tag(markup, "/about")).not.toMatch(/router-link|aria-current/)
  })
})

const WEB = "@solidjs/web"

describe("Portal", () => {
  const entries = {
    "#teleports": '<div data-hamur-portal><p id="m">x</p></div>',
    "#modals": "<div data-hamur-portal><i>q</i></div>",
    body: "<div data-hamur-portal><b>y</b></div><div data-hamur-portal><u>z</u></div>",
  }

  test("returns the output of each Portal under the selector its mount names, body by default", async () => {
    const result = await render(context([{ id: "p", component: Teleports }]))
    expect(result.teleports).toEqual(entries)
    expect(await text(result.body)).not.toContain('id="m"')
    expect(await text(result.body)).toContain("<span")
  })

  test("a streamed render fills teleports by the time the stream ends", async () => {
    const result = await render(context([{ id: "p", component: Teleports }], { stream: true }))
    expect(await text(result.body)).toContain("after")
    expect(result.teleports).toEqual(entries)
  })

  test("takes no hydration key for the portal's children", async () => {
    const result = await render(context([{ id: "p", component: Teleports }]))
    expect(result.teleports?.["#teleports"]).not.toContain("_hk")
  })

  test("leaves document alone after the render", async () => {
    await render(context([{ id: "p", component: Teleports }]))
    expect("document" in globalThis).toBe(false)
  })

  test("the markup after a server Portal has the keys Solid's own server Portal leaves for the client's Portal (createOwner of solid-js/internal)", async () => {
    const web = await import("@solidjs/web")
    const { Portal: OwnPortal } = await import("./runtime/portal.ts")
    const after = (portal: Component<any>) =>
      web.renderToString(
        () =>
          [
            createComponent(portal, { children: "x" }),
            web.ssr(["<span", ">after</span>"], web.ssrHydrationKey()),
          ] as never,
      )
    expect(after(OwnPortal)).toMatch(/<span _hk=[^>]+>after/)
    expect(after(OwnPortal)).toBe(after(web.Portal as Component<any>))
  })

  test("serverPortal moves only the Portal import to the adapter", () => {
    const kept = serverPortal(`import { Portal, Show as S } from "${WEB}";\nx`).split("\n")
    expect(kept[0]).toBe(`import { Show as S } from "${WEB}";`)
    expect(kept[1]).toMatch(/^import \{ Portal \} from ".*runtime\/portal\.ts";$/)
    expect(kept[2]).toBe("x")
    expect(serverPortal(`import { Portal as P } from "${WEB}";`)).toMatch(
      /^import \{ Portal as P \} from ".*runtime\/portal\.ts";$/,
    )
    expect(serverPortal(`import { Show } from "${WEB}";`)).toBe(`import { Show } from "${WEB}";`)
  })
})

describe("ClientOnly", () => {
  test("renders the fallback on the server", async () => {
    expect(await html([{ id: "p", component: Client }])).toBe("<div><i>wait</i></div>")
  })
})

describe("Await and useDeferred (10 section 2.5)", () => {
  const fulfilled = <T>(value: T) => Object.assign(Promise.resolve(value), { status: "fulfilled", value })
  const rejected = (reason: unknown) => {
    const promise = Promise.reject(reason)
    promise.catch(() => {})
    return Object.assign(promise, { status: "rejected", reason })
  }
  const pending = () => new Promise<string>(() => {})

  const awaiting = (resolve: Promise<string>, error?: (error: Error) => any) => () =>
    createComponent(Await<Promise<string>>, {
      resolve,
      fallback: "loading",
      ...(error ? { error } : {}),
      children: (value: string) => `ok:${value}`,
    })

  test("is exported", () => {
    expect(typeof Await).toBe("function")
    expect(typeof useDeferred).toBe("function")
  })

  test("a pending value shows the fallback", async () => {
    expect(await html([{ id: "p", component: awaiting(pending()) }])).toContain("loading")
  })

  test("a pending value streams the fallback in the first chunk", async () => {
    const result = await render(context([{ id: "p", component: awaiting(pending()) }], { stream: true }))
    const reader = (result.body as ReadableStream<Uint8Array>).getReader()
    const first = new TextDecoder().decode((await reader.read()).value)
    void reader.cancel()
    expect(first).toContain("loading")
    expect(first).not.toContain("ok:")
  })

  test("a settled value renders in place", async () => {
    expect(await html([{ id: "p", component: awaiting(fulfilled("ready")) }])).toContain("ok:ready")
  })

  test("a rejection renders the error slot", async () => {
    const component = awaiting(rejected(new Error("Internal Server Error")), (error) => `err:${error.message}`)
    expect(await html([{ id: "p", component }])).toContain("err:Internal Server Error")
  })

  test("useDeferred reads the settled value", async () => {
    const Page = () => {
      const value = useDeferred(fulfilled("v"))
      return () => `got:${value()}`
    }
    expect(await html([{ id: "p", component: Page as never }])).toContain("got:v")
  })
})

describe("useAsyncData", () => {
  const app = () => ({ asyncData: createAsyncData({ ssr: true }) }) as unknown as AppContext

  for (const stream of [false, true]) {
    test(`renders again until entries started by earlier data have finished (stream: ${stream})`, async () => {
      const calls: string[] = []
      const ctx = app()
      const output = await html([{ id: "p", component: Async, props: { calls } }], { app: ctx, stream })
      expect(output).toBe("<p>A AB</p>")
      expect(calls).toEqual(["a", "b"])
      expect(ctx.asyncData.dump()).toEqual({ a: { data: "A" }, b: { data: "AB" } })
    })
  }

  test("the server waits for a lazy entry as for any other", async () => {
    const calls: string[] = []
    const ctx = app()
    const output = await html([{ id: "p", component: Async, props: { calls, lazy: true } }], { app: ctx })
    expect(output).toBe("<p>A AB</p>")
    expect(calls).toEqual(["a", "b"])
    expect(ctx.asyncData.dump()).toEqual({ a: { data: "A" }, b: { data: "AB" } })
  })

  test("a level mounts again when its entry key changes and stays when the key does not", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/key-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual([
      ["mounted", ["create"]],
      ["same key", []],
      ["new key", ["create", "destroy"]],
      ["no key", ["create", "destroy"]],
      ["no key again", []],
    ])
  })

  test("an accessor key switches the instance to the new key on the client", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/rekey-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out) as {
      causes: unknown
      seen: string[]
      calls: string[]
      afterOldKey: number
      shared: Record<string, string>
      signal: unknown
    }
    expect(result.seen).toEqual([
      "pending undefined",
      "success data of a",
      "pending undefined",
      "success data of b",
      "pending data of b",
      "success data of b",
    ])
    expect(result.calls.slice(0, 3)).toEqual(["a", "b", "b"])
    expect(result.causes).toEqual({
      k: ["initial", "refresh:manual", "refresh:manual", "watch", "refresh:hook", "refresh:hook"],
      j: ["initial", "refresh:hook"],
    })
    expect(result.afterOldKey).toBe(0)
    expect(result.shared).toEqual({ a: "2", b: "1", slot1: "1" })
    expect(result.signal).toEqual({
      requests: ["/slow/a true", "/slow/b false", "/api/later false"],
      idle: "idle",
      executed: "success",
    })
  })
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

describe("useAsyncData(fn, input)", () => {
  const calls: string[] = []
  const handler = <I, O>(name: string, run: (input: I) => O) =>
    Object.assign(
      async (input: I, init?: { signal?: AbortSignal; event?: unknown }) => (
        calls.push(`${name} ${JSON.stringify(input)} ${init?.signal instanceof AbortSignal}`),
        run(input)
      ),
      { id: name, url: `/_hamur/fn/${name}`, method: "GET" as const, [Symbol.for("hamur.function")]: true },
    )
  const post = handler("getPost", (input: { id: number }) => ({ title: `post ${input.id}` })) as unknown as Handler<
    { id: number },
    { title: string }
  >
  const list = handler("list", () => ["a", "b"]) as unknown as Handler<undefined, string[]>
  beforeEach(() => void (calls.length = 0))
  const serve = (props: Record<string, unknown>, asyncData = createAsyncData({ ssr: true })) =>
    html([{ id: "p", component: HandlerCase, props }], { app: { asyncData } as unknown as AppContext })

  test("two components with the same input make one call, and the payload key is asyncDataKey(fn, input)", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const output = await html(
      [
        { id: "l", component: HandlerCase, props: { fn: post, input: { id: 1 } } },
        { id: "p", component: HandlerCase, props: { fn: post, input: { id: 1 } } },
      ],
      { app: { asyncData } as unknown as AppContext },
    )
    expect(output.match(/success/g)).toHaveLength(2)
    expect(calls).toEqual(['getPost {"id":1} true'])
    expect(Object.keys(asyncData.dump())).toEqual([asyncDataKey(post, { id: 1 })])
  })

  test("a changed input fetches and keys anew, and an accessor input is read", async () => {
    const asyncData = createAsyncData({ ssr: true })
    await serve({ fn: post, input: { id: 1 } }, asyncData)
    await serve({ fn: post, input: () => ({ id: 2 }) }, asyncData)
    expect(calls).toEqual(['getPost {"id":1} true', 'getPost {"id":2} true'])
    expect(Object.keys(asyncData.dump()).sort()).toEqual(
      [asyncDataKey(post, { id: 1 }), asyncDataKey(post, { id: 2 })].sort(),
    )
  })

  test("the entry hydrates from the payload with no second call", async () => {
    const asyncData = createAsyncData({
      initial: { [asyncDataKey(post, { id: 1 })]: { data: { title: "from payload" } } },
    })
    expect(await serve({ fn: post, input: { id: 1 } }, asyncData)).toContain('{"title":"from payload"} success')
    expect(calls).toEqual([])
  })

  test("no input with options: the second argument is the input, never the options", async () => {
    const asyncData = createAsyncData({ ssr: true })
    expect(await serve({ fn: list, input: undefined, options: { lazy: true } }, asyncData)).toContain(
      '["a","b"] success',
    )
    expect(calls).toEqual(["list undefined true"])
    expect(asyncData.isLazy(asyncDataKey(list))).toBe(true)
  })

  test("useLazyAsyncData and createUseAsyncData take the handler form, and useAsyncDataEntry reads it by (fn, input)", async () => {
    const asyncData = createAsyncData({ ssr: true })
    await serve({ fn: post, input: { id: 1 }, form: "lazy" }, asyncData)
    expect(asyncData.isLazy(asyncDataKey(post, { id: 1 }))).toBe(true)
    await serve({ fn: post, input: { id: 2 }, form: "factory" }, asyncData)
    expect(asyncData.isLazy(asyncDataKey(post, { id: 2 }))).toBe(false)
  })

  test("an accessor input reacts on the client: two components share one call, a change keys anew and router.refresh(fn) reaches both inputs", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/handler-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out) as {
      shared: { calls: number[]; keys: string[]; expected: string[] }
      rekeyed: { calls: number[]; keys: string[]; expected: string[]; seen: string[] }
      refreshed: number[]
      hydratedCalls: number
    }
    expect(result.shared.calls).toEqual([1])
    expect(result.shared.keys).toEqual(result.shared.expected)
    expect(result.rekeyed.calls).toEqual([1, 2])
    expect(result.rekeyed.keys).toEqual(result.rekeyed.expected)
    expect(result.rekeyed.seen).toEqual(["pending undefined", "success post 1", "pending undefined", "success post 2"])
    expect(result.refreshed).toEqual([1, 1, 2, 2])
    expect(result.hydratedCalls).toBe(0)
  })

  test("input and data are inferred from fn, and a wrong input is a type error", () => {
    const typed = () => {
      const { data } = useAsyncData(post, { id: 1 })
      const same: Equal<ReturnType<typeof data>, { title: string } | undefined> = true
      const withAccessor = useAsyncData(post, () => ({ id: 1 }))
      const none = useAsyncData(list)
      const lazy = useLazyAsyncData(post, { id: 1 })
      const wrong = () => {
        // @ts-expect-error id is a number
        useAsyncData(post, { id: "1" })
        // @ts-expect-error list takes no input
        useAsyncData(list, { lazy: true })
        // @ts-expect-error the handler returns { title }, not a number
        const title: number = useAsyncData(post, { id: 1 }).data()?.title
        return title
      }
      return [same, withAccessor, none, lazy, wrong]
    }
    expect(typeof typed).toBe("function")
  })
})

describe("useHead", () => {
  for (const stream of [false, true]) {
    test(`an entry is pushed once when the page renders again for async data (stream: ${stream})`, async () => {
      const head = createHead()
      const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
      expect(await html([{ id: "p", component: HeadAsync }], { app, head, stream })).toBe("<p>A</p>")
      expect(head.render().head).toEqual(["<script data-hamur-head>window.marker=1</script>"])
    })
  }
})

const BASED_HREFS = ["/base/about", "/base/", "https://example.com/x", "?page=2", "#top"]
const BASED_CALLS = [
  ["navigate", "/base/about", undefined],
  ["replace", "/base/", { scroll: false }],
  ["prefetch", "/base/blog?x=1"],
  ["navigate", { name: "blog-slug", params: { slug: "x" } }, undefined],
  ["navigate", "https://example.com/", undefined],
  ["prefetch", "#top"],
]

function recordingNavigator(calls: unknown[][]) {
  return {
    navigate: (to: unknown, options?: unknown) => void calls.push(["navigate", to, options]),
    replace: (to: unknown, options?: unknown) => void calls.push(["replace", to, options]),
    prefetch: (to: unknown) => void calls.push(["prefetch", to]),
    back() {},
    forward() {},
  }
}

const hrefsOf = (body: string) => [...body.matchAll(/href="([^"]*)"/g)].map((match) => match[1])

describe("baseURL", () => {
  test("Link resolves a named route through the context href, under baseURL, and marks it active on that route", async () => {
    expect(hrefsOf(await html([{ id: "p", component: NamedLink }], {}))).toEqual(["/blog/x"])
    expect(hrefsOf(await html([{ id: "p", component: NamedLink }], { baseURL: "/base/" }))).toEqual(["/base/blog/x"])
    expect(
      await html([{ id: "p", component: NamedLink }], {
        baseURL: "/base/",
        route: route({ name: "blog-slug", path: "/blog/x", params: { slug: "x" } }),
      }),
    ).toContain('aria-current="page"')
  })

  test("Link puts app paths under baseURL and useRouter prefixes string targets only", async () => {
    const calls: unknown[][] = []
    const body = await html([{ id: "p", component: BasedLinks }], {
      baseURL: "/base/",
      navigator: recordingNavigator(calls),
    } as Partial<RenderContext>)
    expect(hrefsOf(body)).toEqual(BASED_HREFS)
    expect(calls).toEqual(BASED_CALLS)
  })
})

test("showError is exported", async () => {
  const { showError } = await import("./index.ts")
  expect(typeof showError).toBe("function")
})

describe("useFetch key, pick and clear", () => {
  test("key is the store key and not a request option, pick narrows the stored data, clear resets the entry", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const requests: Array<[string, Record<string, unknown>]> = []
    const fetch = (async (url: string, options: Record<string, unknown>) => (
      requests.push([url, options]),
      { id: 1, secret: "s" }
    )) as unknown as AppContext["fetch"]
    let clear!: () => void
    const out: { clear?: () => void } = {}
    expect(
      await html([{ id: "p", component: Fetched, props: { out } }], {
        app: { asyncData, fetch } as unknown as AppContext,
      }),
    ).toBe("<p>1</p>")
    expect(asyncData.dump()).toEqual({ k: { data: { id: 1 } } })
    clear = out.clear!
    expect(requests).toHaveLength(1)
    expect(requests[0]![0]).toBe("/api/x")
    expect(Object.keys(requests[0]![1]).sort()).toEqual(["signal"])
    asyncData.subscribe("k", () => {})
    clear()
    expect(asyncData.get("k")).toMatchObject({ status: "idle", data: undefined })
  })
})

describe("navigateTo", () => {
  const calls: unknown[][] = []
  const target = {
    navigator: {
      navigate: async (...args: unknown[]) => void calls.push(["navigate", ...args]),
      replace: async (...args: unknown[]) => void calls.push(["replace", ...args]),
    },
    href: (to: unknown) => (typeof to === "string" && to.startsWith("/") ? `/base${to}` : String(to)),
    origin: "http://localhost",
  }

  const reset = () => {
    setNavigateTarget(undefined)
    calls.length = 0
  }
  beforeEach(reset)
  afterEach(reset)

  test("navigates, replaces, and refuses another origin without external: true", async () => {
    setNavigateTarget(target)
    await navigateTo("/b")
    await navigateTo("/b", { replace: true })
    expect(() => navigateTo("https://x.example" as string)).toThrow("external: true")
    await navigateTo("https://x.example", { external: true })
    expect(calls).toEqual([
      ["navigate", "/base/b", { external: false }],
      ["replace", "/base/b", { external: false }],
      ["navigate", "https://x.example", { external: true }],
    ])
  })

  test("Navigate during SSR throws the redirect navigateTo throws there", async () => {
    await expect(
      render(context([{ id: "p", component: () => createComponent(Navigate, { to: "/b" }) }])),
    ).rejects.toMatchObject({ to: "/b", status: 302 })
  })

  test("throws a redirect with redirectCode where nothing navigates", () => {
    expect(() => navigateTo("/login", { redirectCode: 301 })).toThrow()
    try {
      navigateTo("/login", { redirectCode: 301 })
    } catch (thrown) {
      expect(thrown).toMatchObject({ to: "/login", status: 301 })
    }
  })
})

describe("blocked link schemes", () => {
  test("useRouter().navigate() and replace() reject a blocked scheme with a 400 HamurError and never reach the navigator", async () => {
    const { routerOf } = await import("./context.ts")
    const calls: unknown[][] = []
    const router = routerOf(
      {
        navigate: (to: unknown, options?: unknown) => void calls.push(["navigate", to, options]),
        replace: (to: unknown, options?: unknown) => void calls.push(["replace", to, options]),
      } as never,
      "/base/",
    )
    for (const to of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x"]) {
      for (const run of [() => router.navigate(to), () => router.replace(to)]) {
        const error = await run().then(
          () => undefined,
          (thrown: unknown) => thrown,
        )
        expect(isHamurError(error)).toBe(true)
        expect((error as { status: number }).status).toBe(400)
      }
    }
    await router.navigate("mailto:a@b.c", { external: true })
    expect(calls).toEqual([["navigate", "mailto:a@b.c", { external: true }]])
  })
})

const RequestCase = await load("Request")

describe("request helpers", () => {
  test("useRequestURL, useRequestHeader, useRequestHeaders, useRequestEvent and useRequestFetch read the request on the server", async () => {
    const request = new Request("http://example.test/p?x=1", { headers: { "accept-language": "tr", cookie: "c=1" } })
    const app = { event: { request, url: new URL(request.url) }, fetch: () => {} } as never as AppContext
    expect(await html([{ id: "p", component: RequestCase }], { app })).toBe("<p>example.test|tr|cookie|true|true</p>")
  })
})

const ResponseCase = await load("Response")

describe("response helpers", () => {
  test("setResponseStatus, useResponseHeader and the components write event.response on the server", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const app = { event } as never as AppContext
    expect(await html([{ id: "p", component: ResponseCase }], { app })).toBe("<p>own markup 1</p>")
    expect([
      event.response.status,
      event.response.statusText,
      event.response.headers.get("x-a"),
      event.response.headers.get("x-b"),
    ]).toEqual([410, "Gone Away", "1", "2"])
  })

  test("without an event they do nothing", async () => {
    const app = {} as never as AppContext
    expect(await html([{ id: "p", component: ResponseCase }], { app })).toBe("<p>own markup undefined</p>")
  })
})

const entryCases = await import("./test/EntryCase.tsx")

describe("async data entry, clearState and callOnce", () => {
  const setup = async () => {
    const { createAppContext, createState } = await import("hamur/adapter")
    const asyncData = createAsyncData({ ssr: true })
    const state = createState()
    return {
      asyncData,
      state,
      app: createAppContext({ state, asyncData, config: { public: {} }, head: createHead() }),
    }
  }

  test("useAsyncDataEntry shows the entry of another component's key, undefined without one, and writing it keeps status and notifies", async () => {
    const { app, asyncData } = await setup()
    asyncData.fetch("todos", async () => [1, 2])
    await asyncData.settled()
    expect(await html([{ id: "p", component: entryCases.Entry as Component<any> }], { app })).toBe(
      "<p>[1,2]|undefined</p>",
    )
    let notified = 0
    asyncData.subscribe("todos", () => void notified++)
    entryCases.probe.write([3])
    expect(asyncData.get("todos")).toMatchObject({ status: "success", data: [3] })
    expect(notified).toBe(1)
  })

  test("clearState from a component puts a key back to the init its useState gave", async () => {
    const { app, state } = await setup()
    await html([{ id: "p", component: entryCases.Cleared as Component<any> }], { app })
    expect(state.get("count")).toBe(0)
  })

  test("callOnce runs a key once however often it is called in a render", async () => {
    const { app } = await setup()
    entryCases.probe.calls.length = 0
    await html([{ id: "p", component: entryCases.Once as Component<any> }], { app })
    await Promise.resolve()
    expect(entryCases.probe.calls).toEqual(["a"])
  })
})

test("useRouter().resolve() of a named route gives its href", async () => {
  await html([{ id: "p", component: Revalidation }])
  expect(revalidationProbe.router!.resolve({ name: "users-id", params: { id: 1 } } as never).href).toBe("/users/1")
})

import { refreshCookie } from "./index.ts"
const CookieConfig = await load("CookieConfig")

function configApp(values: Record<string, string>, refreshed: string[] = []) {
  const cookies = {
    get: (name: string) => values[name],
    set: () => {},
    subscribe: () => () => {},
    refresh: (name: string) => void refreshed.push(name),
  }
  return { cookies, config: { public: { theme: { dark: false } } } } as unknown as AppContext
}

describe("refreshCookie and the public runtime config", () => {
  test("the next render shows the refreshed cookie and a nested key of useRuntimeConfig().public", async () => {
    const values = { theme: "light" }
    const refreshed: string[] = []
    const app = configApp(values, refreshed)
    const draw = () => html([{ id: "p", component: CookieConfig }], { app })
    expect(await draw()).toBe("<p>light false</p>")
    values.theme = "dark"
    refreshCookie("theme", { app })
    expect(refreshed).toEqual(["theme"])
    expect(await draw()).toBe("<p>dark false</p>")
  })
})

const fetchCases = await import("./test/FetchCases.tsx")

describe("createUseFetch, lazy variants and pending", () => {
  const setup = async (config: Record<string, unknown> = {}) => {
    const { createAppContext, createState } = await import("hamur/adapter")
    const seen: Array<{ path: string; xk: string | null }> = []
    const fetch = createFetch({
      local: () => async (request) => {
        const url = new URL(request.url)
        seen.push({ path: url.pathname, xk: request.headers.get("x-k") })
        return Response.json({ path: url.pathname })
      },
    })
    const asyncData = createAsyncData({ ssr: true })
    return {
      seen,
      asyncData,
      app: createAppContext({
        state: createState(),
        asyncData,
        config: { public: {}, ...config },
        head: createHead(),
        fetch,
      }),
    }
  }
  const show = async (app: AppContext, component: unknown) =>
    html([{ id: "p", component: component as Component<any> }], { app })

  test("useApi('/todos') hits /api/todos with x-k, a call's header and baseURL win, and the key is the core fetchKey", async () => {
    const { app, asyncData, seen } = await setup()
    expect(await show(app, fetchCases.Created)).toBe("<p>/api/todos|/v2/other</p>")
    expect(seen).toEqual([
      { path: "/api/todos", xk: "1" },
      { path: "/v2/other", xk: "2" },
    ])
    expect(Object.keys(asyncData.dump()).sort()).toEqual(
      [
        fetchKey("/other", { baseURL: "/v2", headers: { "x-k": "2" } }),
        fetchKey("/todos", { baseURL: "/api", headers: { "x-k": "1" } }),
      ].sort(),
    )
  })

  test("createUseFetch takes the $fetch of its second argument, and a function default gets the call's options", async () => {
    const { app, seen } = await setup()
    const own: unknown[] = []
    fetchCases.probe.client = Object.assign(
      async (url: string, options: Record<string, unknown>) => (own.push([url, options.baseURL]), { path: url }),
      { raw: () => {} },
    )
    expect(await show(app, fetchCases.Own)).toBe("<p>/x</p>")
    expect(own).toEqual([["/x", "/fn"]])
    expect(seen).toEqual([])
  })

  test("createUseAsyncData puts its defaults under the call's options", async () => {
    const { app } = await setup()
    expect(await show(app, fetchCases.Doubled)).toBe("<p>42|22</p>")
  })

  test("useLazyFetch and useLazyAsyncData are the call with lazy: true; the server waits as for lazy, and pending is false once settled", async () => {
    const { app, asyncData } = await setup()
    expect(await show(app, fetchCases.Lazy)).toBe("<p>/api/a|success|false|7|false</p>")
    expect(asyncData.isLazy(fetchKey("/api/a"))).toBe(true)
    expect(asyncData.isLazy("lazy-k")).toBe(true)
  })

  test("pending is true for an idle entry with no data only under app.asyncData.pendingWhenIdle, and false after an error", async () => {
    expect(await show((await setup()).app, fetchCases.Pending)).toBe("<p>idle:false|error:false</p>")
    expect(await show((await setup({ pendingWhenIdle: true })).app, fetchCases.Pending)).toBe(
      "<p>idle:true|error:false</p>",
    )
  })
})

const matchesCase = await import("./test/MatchesCase.tsx")

describe("useRouteData and useMatches", () => {
  const matched = [
    { name: "parent", path: "/p", meta: {} },
    { name: "child", path: "/p/:id", meta: {} },
  ]
  const data = { parent: { title: "Parent" }, child: { title: "Child" }, other: { title: "Other" } }

  test("a layout shows the titles of the matched routes, the data of a route in the chain, nothing for a route that is not matched, and its own useData stays scoped", async () => {
    const body = await html([{ id: "layout:default", component: matchesCase.default as never }], {
      route: route({ matched, params: { id: "7" } }),
      payload: { data },
    })
    expect(body).toBe("<p>Parent,Child|undefined|undefined|Child|null|;id=7</p>")
  })

  test("a matched route without data has data undefined and keeps its params", async () => {
    const body = await html([{ id: "layout:default", component: matchesCase.default as never }], {
      route: route({ matched, params: { id: "1" } }),
      payload: { data: { child: { title: "Child" } } },
    })
    expect(body).toBe("<p>,Child|undefined|undefined|Child|null|;id=1</p>")
  })
})

const segmentsCase = await import("./test/SegmentsCase.tsx")

describe("useLayoutSegment, useLayoutSegments and outlet context", () => {
  const matched = [
    { name: "blog", path: "/blog", meta: {} },
    { name: "blog-slug", path: "/blog/:slug", meta: {} },
  ]
  const at = (path: string) => ({ route: route({ path, matched, params: { slug: "hello" } }) })
  const entries = () => [
    { id: "layout:default", component: segmentsCase.Root as never },
    { id: "blog", component: segmentsCase.Blog as never },
    { id: "blog-slug", component: segmentsCase.Post as never },
  ]

  test("each level sees the segments below it", async () => {
    const body = await html(entries(), at("/blog/hello"))
    expect(body).toContain("<i>layout=blog:blog/hello</i>")
    expect(body).toContain("<i>blog=hello:hello</i>")
    expect(body).toContain("<i>post=null:</i>")
  })

  test("the context of the nearest Outlet reaches the entries below it", async () => {
    const body = await html(
      [
        { id: "layout:default", component: segmentsCase.Top as never },
        { id: "blog", component: segmentsCase.Mid as never },
        { id: "blog-slug", component: segmentsCase.Bottom as never },
      ],
      at("/blog/hello"),
    )
    expect(body).toBe("<div><div><b>ada</b><u>inner</u></div></div>")
  })

  test("with a slot name they are those of the path that slot matched, and none for its default or an unknown name", async () => {
    const slots = {
      team: {
        components: [],
        match: {
          path: "/blog/hello",
          params: { slug: "hello" },
          matched: [
            { name: "blog", path: "/blog" },
            { name: "blog@team-slug", path: "/blog/:slug" },
          ],
        },
      },
      modal: {
        components: [],
        route: route({ path: "/photo/7", matched: [{ name: "blog@modal-photo-id", path: "/photo/:id", meta: {} }] }),
      },
      fallback: { components: [] },
    }
    const body = await html(
      [{ id: "blog", component: segmentsCase.Slotted as never, outlets: slots }],
      at("/blog/other"),
    )
    expect(body).toContain("<i>team=hello:hello</i>")
    expect(body).toContain("<i>modal=photo:photo/7</i>")
    expect(body).toContain("<i>fallback=null:</i>")
    expect(body).toContain("<i>nope=null:</i>")
  })

  test("the segments follow a navigation", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/segments-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual([
      ["mounted", ["blog=hello", "layout=blog/hello", "post="]],
      ["navigated", ["blog=other", "layout=blog/other"]],
    ])
  })
})

const routeStateCase = await import("./test/RouteStateCase.tsx")

const markdownPageCase = await import("./test/MarkdownPageCase.tsx")

describe("useMarkdownPage", () => {
  const markdownPage = {
    frontmatter: { title: "Intro" },
    headings: [{ depth: 2, id: "first", text: "First" }],
    toc: [{ id: "first", text: "First", depth: 2, children: [] }],
  }
  const show = (page?: typeof markdownPage) =>
    html([
      { id: "layout:default", component: markdownPageCase.Layout as never },
      { id: "intro", component: markdownPageCase.Page as never, ...(page ? { markdownPage: page } : {}) },
    ])

  test("a layout and the page read the markdownPage of the page entry", async () => {
    expect(await show(markdownPage)).toContain("First")
    expect(await show(markdownPage)).toContain("<p>Intro</p>")
  })

  test("it is undefined when the page is not a Markdown or MDX page", async () => {
    const body = await show()
    expect(body).toContain("none")
    expect(body).toContain("<p>none</p>")
  })
})

describe("useRoute status, error and renderMode", () => {
  const show = async (payload: Record<string, unknown>, error?: ReturnType<typeof createError>) => {
    const component = routeStateCase.default as never
    return html([{ id: "p", component }], {
      payload,
      ...(error ? { tree: { components: [{ id: "p", component }], error } } : {}),
    })
  }

  test("a loader's status, the page's render mode and no error on an ordinary page", async () => {
    expect(await show({ serverRendered: true, status: 203 })).toBe("<p>203|ssr|none</p>")
    expect(await show({ serverRendered: true })).toBe("<p>200|ssr|none</p>")
  })

  test("an error page shows the error's status and value, whatever status the payload holds", async () => {
    expect(await show({ serverRendered: true, status: 203 }, createError({ status: 404, message: "Not here" }))).toBe(
      "<p>404|ssr|404</p>",
    )
  })

  test("a page the prerender marked is prerendered and an SPA shell is spa", async () => {
    expect(await show({ serverRendered: true, prerendered: true })).toBe("<p>200|prerendered|none</p>")
    expect(await show({ serverRendered: false })).toBe("<p>200|spa|none</p>")
  })
})

describe("useForm(fn) and useOptimistic read handler runs", () => {
  const hang = Object.assign(() => new Promise<string>(() => {}), {
    id: "save",
    url: "/_hamur/fn/save",
    method: "POST" as const,
  }) as unknown as Handler<{ email: string }, string>
  const refused = {
    id: "save",
    error: {
      status: 400,
      message: "Invalid",
      data: { issues: [{ path: ["email"], message: "Email is invalid" }], values: { email: "kept" } },
    },
  }
  const inputOf = (markup: string) =>
    Object.fromEntries(
      [...markup.match(/<input([^>]*)>/)![1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
    )
  const page = (overrides: object, run?: boolean) =>
    html([{ id: "p", component: HandlerForm, props: { fn: hang, run } }], overrides as Partial<RenderContext>)

  test("a no-JS refusal of the handler fills its field, and fields are typed from the handler", async () => {
    const markup = await page({ payload: { handlerState: refused }, app: {} })
    expect(inputOf(markup)).toEqual({ name: "email", type: "email", value: "kept", "aria-invalid": "true" })
    expect(markup).toContain("<i>false false 1 1</i>")
  })

  test("a running useAction(fn, { instance: 7 }) is pending on for(7) only and reaches useOptimistic", async () => {
    const app = {}
    const markup = await page({ app }, true)
    expect(markup).toContain("<i>false true 0 2</i>")
    expect(pendingRuns(app)).toMatchObject([{ fn: hang, instance: 7, input: { email: "a" } }])
  })
})

describe("useServerSeoMeta and useHeadSafe", () => {
  test("a page rendered again for async data pushes its server tag once, marked s; useHeadSafe drops what is not allowed", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    expect(await html([{ id: "p", component: HeadServer }], { app, head })).toBe("<p>A</p>")
    expect(head.render().head).toEqual([
      '<meta property="og:title" content="OG" data-hamur-head="s">',
      '<link rel="icon" href="/i.png" data-hamur-head>',
    ])
  })
})

describe("head components", () => {
  test("each component pushes one entry for its lifetime and renders nothing; one in a branch that is off adds no tag", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    await html([{ id: "p", component: HeadComponents }], { app, head })
    const out = head.render()
    const tags = out.head.join("")
    expect(tags).toContain("<title>About | Site</title>")
    expect(tags).toContain('<meta name="description" content="x" data-hamur-head>')
    expect(tags).toContain('<link rel="canonical" href="https://example.com/about" data-hamur-head>')
    expect(tags).toContain('<script type="application/ld+json" data-hamur-head>{}</script>')
    expect(tags).toContain("p{color:red}")
    expect(tags).not.toContain("noindex")
    expect(out.htmlAttrs).toContain('lang="en"')
    expect(out.bodyAttrs).toContain('class="dark"')
    const head2 = createHead()
    await html([{ id: "p", component: HeadComponents, props: { show: true } }], { app, head: head2 })
    expect(head2.render().head.join("")).toContain('<meta name="robots" content="noindex" data-hamur-head>')
  })
})

describe("route boundaries", () => {
  const tree = (page: unknown) =>
    [
      { id: "dash", component: Layout, props: { title: "Dash" }, boundary: { error: BoundaryView } },
      { id: "dash-broken", component: page, boundary: { error: BoundaryView } },
    ] as RenderContext["tree"]["components"]

  test("a page that throws renders the boundary inside the layout, with the error's status and payload.boundary", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const payload: Record<string, unknown> = {}
    const body = (
      await html(tree(Broken), {
        app: { event } as never as AppContext,
        payload,
        route: route({ name: "dash-broken" }),
      })
    ).replace(/<script>[\s\S]*<\/script>$/, "")
    expect(body).toBe("<main><h2>Dash</h2><section>Boundary 500 page broke page broke function</section></main>")
    expect(event.response.status).toBe(500)
    expect(payload.status).toBe(500)
    expect((payload.boundary as { id: string }).id).toBe("dash-broken:error")
  })

  test("a throw with fatal: true is not caught", async () => {
    await expect(render(context(tree(Fatal)))).rejects.toThrow()
  })

  test("a Navigate under a route boundary throws its redirect unmasked, and no boundary reports it", async () => {
    const masked: unknown[] = []
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const app = {
      event,
      maskError: (error: unknown) => (masked.push(error), createError({ status: 500 })),
    } as unknown as AppContext
    const entries = tree(() => createComponent(Navigate, { to: "/b" }))
    await expect(render(context(entries, { app }))).rejects.toMatchObject({ to: "/b", status: 302 })
    expect(masked).toEqual([])
    expect(event.response.status).toBe(200)
  })

  test("a page without a covering boundary throws as before", async () => {
    await expect(render(context([{ id: "p", component: Broken }]))).rejects.toThrow("page broke")
  })

  test("a boundary entry of the tree renders with useError() holding its error", async () => {
    const error = { status: 500, message: "from load", statusText: "x", route: "dash-broken" }
    expect(
      (
        await html([
          { id: "dash", component: Layout, props: { title: "Dash" } },
          { id: "dash-broken:error", caught: "error", component: BoundaryView, props: { error, clearError: () => {} } },
        ])
      ).replace(/<script>[\s\S]*<\/script>$/, ""),
    ).toBe("<main><h2>Dash</h2><section>Boundary 500 from load from load function</section></main>")
  })

  test("an error the boundary itself throws reaches no boundary above it", async () => {
    const entries = tree(Broken)
    entries[1] = { ...entries[1]!, boundary: { error: Broken } }
    await expect(render(context(entries))).rejects.toThrow()
  })
})

describe("not-found components", () => {
  const error = { status: 404, message: "Not Found", statusText: "Not Found" }

  test("a page that throws notFound() renders the not-found component, not the route boundary, with 404 and payload.boundary", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const payload: Record<string, unknown> = {}
    const entries = [
      { id: "dash", component: Layout, props: { title: "Dash" } },
      { id: "dash-broken", component: Missing, boundary: { error: Broken, notFound: BoundaryView } },
    ] as RenderContext["tree"]["components"]
    const body = (
      await html(entries, { app: { event } as never as AppContext, payload, route: route({ name: "dash-broken" }) })
    ).replace(/<script>[\s\S]*<\/script>$/, "")
    expect(body).toBe("<main><h2>Dash</h2><section>Boundary 404 no item no item function</section></main>")
    expect(event.response.status).toBe(404)
    expect((payload.boundary as { id: string }).id).toBe("dash-broken:not-found")
  })

  test("a status other than 404 under a not-found component alone is not caught", async () => {
    await expect(
      render(context([{ id: "dash-broken", component: Broken, boundary: { notFound: BoundaryView } }])),
    ).rejects.toThrow()
  })

  test("a not-found entry in a parent's Outlet and the root one render with useError() holding their error", async () => {
    expect(
      (
        await html([
          { id: "dash", component: Layout, props: { title: "Dash" } },
          {
            id: "dash:not-found",
            caught: "not-found",
            component: BoundaryView,
            props: { error, clearError: () => {} },
          },
        ])
      ).replace(/<script>[\s\S]*<\/script>$/, ""),
    ).toBe("<main><h2>Dash</h2><section>Boundary 404 Not Found Not Found function</section></main>")
    expect(
      (
        await html([
          { id: ":not-found", caught: "not-found", component: BoundaryView, props: { error, clearError: () => {} } },
        ])
      ).replace(/<script>[\s\S]*<\/script>$/, ""),
    ).toBe("<section>Boundary 404 Not Found Not Found function</section>")
  })
})

describe("Link relative and useResolvedPath", () => {
  const markup = async () => {
    const route_ = route({
      path: "/users/5/",
      params: { id: "5" },
      matched: [{ name: "users-id", path: "/users/:id", meta: {} }],
    })
    return html([{ id: "p", component: RelativeLinks }], { route: route_ })
  }

  test('relative="route" resolves against the filled pattern, not the URL; without it the target stays', async () => {
    const html = await markup()
    expect(html).toContain('href="/users"')
    expect(html).toContain('href="/users/5/edit"')
    expect(html).toContain('href="./edit"')
    expect(html).toContain("/users/5/edit</p>")
  })
})

describe("Time", () => {
  const at = Date.UTC(2026, 10, 15, 15, 47, 30)
  const iso = "2026-11-15T15:45:00.000Z"
  let zone: string | undefined
  beforeAll(() => {
    zone = process.env.TZ
    process.env.TZ = "America/New_York"
    setSystemTime(at)
  })
  afterAll(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
    setSystemTime()
  })
  const config = { public: {} }
  const serverApp = () => {
    const request = new Request("http://example.test/", { headers: { "accept-language": "de-DE,de;q=0.8" } })
    return makeApp({
      state: makeState(),
      config,
      head: createHead(),
      event: { request, url: new URL(request.url) } as never,
    })
  }
  const clientApp = (server: AppContext) =>
    makeApp({ state: makeState(server.state.dump()), config, head: createHead() })
  const expected = [
    `<time datetime="${iso}" data-locale="en-US" data-time-zone="Asia/Tokyo">11/16/2026</time>`,
    `<time datetime="${iso}" data-locale="de-DE" data-time-zone="UTC">15.11.2026</time>`,
    `<time datetime="${iso}" data-locale="en" data-time-zone="UTC">2 minutes ago</time>`,
  ].join("")
  const Group = TimeCase
  const Extra = TimeExtra as Component<any>
  const show = async (Page: Component<any>, app: AppContext) => html([{ id: "p", component: Page }], { app })

  test("the server formats in the explicit zone, the Accept-Language locale and UTC, whatever the process zone is", async () => {
    expect(await show(Group, serverApp())).toBe(`<div>${expected}</div>`)
  })

  test("a client render from the payload state, later and without the request, gives the server's text", async () => {
    const server = serverApp()
    const body = await show(Group, server)
    setSystemTime(at + 600_000)
    expect(await show(Group, clientApp(server))).toBe(body)
    setSystemTime(at)
  })

  test("other props go to the <time> element", async () => {
    expect(await show(Extra, serverApp())).toMatch(/^<time[^>]*class="note"[^>]*>2026<\/time>$/)
  })
})

import { EXPECTED_SCENARIOS } from "../../../tests/utils/transition-scenarios.ts"

test("an update reaches the core as DOM mutations: a page swap, a layout swap, a turned-off page transition and an update with no element", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/transition-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual(EXPECTED_SCENARIOS)
})

describe("LoadingIndicator", () => {
  const serverApp = () => {
    const request = new Request("http://example.test/")
    return makeApp({
      state: makeState(),
      config: { public: {} },
      head: createHead(),
      event: { request, url: new URL(request.url) } as never,
    })
  }
  const show = (Page: Component<any>) => html([{ id: "p", component: Page }], { app: serverApp() })

  test("the server renders the bar with no style attribute", async () => {
    const markup = await show(LoadingCase)
    expect(markup).toMatch(/^<div[^>]*data-hamur-loading-indicator[^>]*><\/div>$/)
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).not.toContain("style")
  })

  test("useLoadingIndicator() gives accessors and the four methods", async () => {
    expect(await show(LoadingProbe as Component<any>)).toBe(
      "<p>clear,error,finish,isLoading,progress,set,start|0|false|false|function</p>",
    )
  })
})

const {
  default: AnnouncerRoute,
  Pinned: AnnouncerPinned,
  PageCase: AnnouncerPage,
  probe: announcerProbe,
} = await import("./test/AnnouncerCase.tsx")

describe("RouteAnnouncer and Announcer", () => {
  const appWith = (routeAnnouncer?: { politeness: "polite" | "assertive" | "off" } | false, server = false) => {
    const request = new Request("http://example.test/")
    return makeApp({
      state: makeState(),
      config: { public: {}, ...(routeAnnouncer === undefined ? {} : { routeAnnouncer }) },
      head: createHead(),
      ...(server ? { event: { request, url: new URL(request.url) } as never } : {}),
    })
  }
  const show = (app: AppContext, Page: Component<any>) => html([{ id: "p", component: Page }], { app })

  test("the server renders the route announcer as the one region, with no style attribute", async () => {
    const markup = await show(appWith(undefined, true), AnnouncerRoute)
    expect(markup.match(/<div/g)).toHaveLength(1)
    for (const part of ['id="__hamur_announcer"', 'aria-live="polite"', 'aria-atomic="true"', 'role="status"'])
      expect(markup).toContain(part)
    expect(markup).not.toContain("style")
    expect(markup).toMatch(/>\s*<\/div>$/)
  })

  test("politeness assertive in the config gives aria-live assertive and role alert, and the prop pins it", async () => {
    const markup = await show(appWith({ politeness: "assertive" }, true), AnnouncerRoute)
    expect(markup).toContain('aria-live="assertive"')
    expect(markup).toContain('role="alert"')
    const off = await show(appWith(undefined, true), AnnouncerPinned)
    expect(off).toContain('aria-live="off"')
    expect(off).not.toContain("role=")
  })

  test("useRouteAnnouncer().polite() is the next announcement", async () => {
    const app = appWith()
    expect(await show(app, AnnouncerRoute)).toMatch(/>\s*<\/div>$/)
    const announcer = announcerProbe.route!
    expect(Object.keys(announcer).sort()).toEqual(["assertive", "message", "polite", "politeness", "set"])
    announcer.polite("Results")
    await Bun.sleep(70)
    expect(await show(app, AnnouncerRoute)).toMatch(/aria-live="polite"[^>]*>Results<\/div>$/)
  })

  test("useAnnouncer().assertive() fills the assertive region and leaves the polite one empty", async () => {
    const app = appWith()
    await show(app, AnnouncerPage)
    announcerProbe.page!.assertive("Saved")
    await Bun.sleep(70)
    const markup = await show(app, AnnouncerPage)
    expect(markup).toMatch(/<div id="__hamur_announcer_polite" aria-live="polite"[^>]*role="status"\s*><\/div>/)
    expect(markup).toMatch(
      /<div id="__hamur_announcer_assertive" aria-live="assertive"[^>]*role="alert"\s*>Saved<\/div>/,
    )
  })

  test("useAnnouncer({ politeness }) is the default of set, and the server renders both regions empty", async () => {
    const app = appWith()
    await show(app, AnnouncerPage)
    announcerProbe.page!.set("Failed")
    await Bun.sleep(70)
    expect(await show(app, AnnouncerPage)).toMatch(/aria-live="assertive"[^>]*role="alert"\s*>Failed<\/div>/)
    expect(await show(appWith(undefined, true), AnnouncerPage)).toMatch(
      /role="status"\s*><\/div>\s*<div[^>]*role="alert"\s*><\/div>/,
    )
  })
})

const { transitionName } = await import("./index.ts")
const NameCase = await load("NameCase")

const HERO_STYLE = /style="[^"]*view-transition-name:\s*hero;?[^"]*"/

describe("transitionName", () => {
  test("the server HTML of an element using it carries view-transition-name", async () => {
    const body = await html([{ id: "p", component: NameCase }])
    expect(body).toMatch(HERO_STYLE)
  })

  test("a name that is not a CSS identifier throws", () => {
    expect(() => transitionName("1x")).toThrow('transitionName("1x") is not a CSS identifier')
  })
})

const IslandCounter = await load("IslandCounter")
const OgCard = await load("OgCard")
const { renderComponent } = await import("./runtime/server.ts")
import { renderOgComponent } from "../../og-image/src/server/component.ts"

describe("renderComponent", () => {
  const islandContext = () => ({
    app: makeApp({ state: makeState(), config: { public: {} }, head: createHead() }),
    url: new URL("http://localhost/post"),
    route: route({ name: "post", path: "/post", fullPath: "/post" }),
    baseURL: "/",
    idPrefix: "i0",
  })

  test("renders a component with its props as a root of its own, its hydration keys under the island's uid", async () => {
    const { html } = await renderComponent(IslandCounter, { start: 2 }, islandContext())
    expect(html).toContain("count 2")
    expect(html).toMatch(/_hk="?i0-/)
  })

  test("a Link to a named route inside an island is HAMUR_E4303: an island ships no route table", async () => {
    await expect(Promise.resolve().then(() => renderComponent(NamedLink, {}, islandContext()))).rejects.toThrow(
      'HAMUR_E4303 Link to the route "blog-slug" cannot render in an island; give it a path',
    )
  })

  test("a Link inside an island takes the href its context gives for a path", async () => {
    const { islandState } = await import("./context.ts")
    const ctx = { ...islandContext(), href: (path: string) => `/shown${path}` }
    expect(islandState(NamedLink, {}, ctx).href("/a")).toBe("/shown/a")
  })

  test("a Portal whose children wait for data on the server is HAMUR_E4304", async () => {
    const outcome = await Promise.resolve()
      .then(() => render(context([{ id: "p", component: PortalWaits }])))
      .then(
        async (result) => text(result.body),
        (error: unknown) => (error as Error).message,
      )
    expect(outcome).toContain("HAMUR_E4304 A Portal's children render synchronously on the server")
  })

  test("the island entry and the server entry meet the island contract", () => {
    const entries: [AdapterIslandEntry, Required<Pick<AdapterServerEntry, "renderComponent">>] = [
      {} as typeof import("./runtime/island.ts"),
      {} as typeof import("./runtime/server.ts"),
    ]
    expect(entries).toHaveLength(2)
  })
})

import { MarkdownTree } from "./markdown-tree.ts"
import {
  COMPONENT_AST,
  MARKDOWN_AST,
  PROPERTY_AST,
  expectComponentHtml,
  expectMarkdownHtml,
  expectPropertyHtml,
} from "../../../tests/utils/markdown-renderer.ts"
const { Alert: MarkdownAlert, Badge: MarkdownBadge } = await import("./test/MarkdownComponents.tsx")

describe("MarkdownTree", () => {
  test("renders the Markdown AST on the server, an internal link through Link", async () => {
    expectMarkdownHtml(await html([{ id: "p", component: MarkdownTree, props: { value: MARKDOWN_AST } }]))
  })

  test("Solid SSR writes no innerHTML, prop:, style, key or ref from a prop; html nodes only with html", async () => {
    const out = await html([{ id: "p", component: MarkdownTree, props: { value: PROPERTY_AST } }])
    expectPropertyHtml(out)
    expect(out).not.toContain("alert(5)")
    expect(out).not.toContain("<b>")
    expect(
      await html([
        {
          id: "p",
          component: MarkdownTree,
          props: { value: ["root", {}, ["html", {}, "<b>raw</b>"]], raw: (raw: string) => raw },
        },
      ]),
    ).toMatch(/<hamur-html[^>]*><b>raw<\/b><\/hamur-html>/)
  })

  test("a component node renders its component with props as written, children and a prop per named slot", async () => {
    expectComponentHtml(
      await html([
        {
          id: "p",
          component: MarkdownTree,
          props: { value: COMPONENT_AST, components: { alert: MarkdownAlert, badge: MarkdownBadge } },
        },
      ]),
    )
  })

  test("MarkdownTree follows its value on the client", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/markdown-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual(["One", "Two"])
  })

  test("MarkdownRenderer keeps the components of the document on screen while the files of a new one load", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/document-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual(["panel 1", "panel 1", "alert"])
  })
})

describe("an OG component template", () => {
  test("renders for its page with the title and inline style, no comment and no hydration key", async () => {
    const html = await renderOgComponent(
      renderComponent,
      OgCard,
      { title: "A" },
      { page: "blog/a", origin: "https://og.hamur.invalid", baseURL: "/" },
    )
    expect(html).toContain("A")
    expect(html).toMatch(/style="[^"]*color:\s*#fff/)
    expect(html).not.toContain("<!--")
    expect(html).not.toContain("_hk")
    expect(html).not.toContain("<script")
  })
})

test("useState, useAsyncData, useLazyAsyncData and createUseAsyncData without a key fail typecheck and throw", () => {
  const useShort = adapterIndex.createUseAsyncData({})
  // @ts-expect-error useState takes a key first
  expect(() => adapterIndex.useState(() => 0)).toThrow(
    'useState() needs a key: useState("name", init) or useState(defineState("name", init))',
  )
  // @ts-expect-error a plain function needs a key first
  expect(() => adapterIndex.useAsyncData(async () => 1)).toThrow(
    'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
  )
  // @ts-expect-error a plain function needs a key first
  expect(() => adapterIndex.useLazyAsyncData(async () => 1, {})).toThrow(
    'useLazyAsyncData() needs a key when its first argument is not a handler: useLazyAsyncData("name", fn)',
  )
  // @ts-expect-error a plain function needs a key first
  expect(() => useShort(async () => 1)).toThrow(
    'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
  )
})

test("an island root's Errored fails the island: app:error hears source island with its name, not a render failure of the page", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/island-error-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual({
    reports: [{ source: "island", island: "Broken", message: "island broke" }],
    logged: ["Island Broken failed to hydrate"],
    children: 0,
  })
})

test("useRouter().navigate in an island throws on an island page and navigates on the client on a fully hydrated page", async () => {
  const ctx = {
    app: makeApp({ state: makeState(), config: { public: {} }, head: createHead() }),
    route: route({ name: "post", path: "/post", fullPath: "/post" }),
    baseURL: "/",
    idPrefix: "i0",
  }
  const { islandState } = await import("./context.ts")
  const routerOn = (context: Parameters<typeof islandState>[2]) => islandState(() => undefined, {}, context).router
  const calls: unknown[] = []
  const navigator = {
    navigate: async (to: string, options?: { replace?: boolean }) => void calls.push([to, options]),
  }
  nameNavigateTo()
  try {
    const onIslandPage = routerOn(ctx)
    expect(() => onIslandPage.navigate("/x")).toThrow(
      "navigate() is not available in an island; call navigateTo(to) of hamur/app",
    )
    const hydrated = routerOn({ ...ctx, baseURL: "/app/", navigator })
    await hydrated.navigate("/x")
    await hydrated.replace("/y")
    expect(calls).toEqual([
      ["/app/x", undefined],
      ["/app/y", { replace: true }],
    ])
    expect(() => hydrated.back()).toThrow("back() is only available in the browser")
  } finally {
    setIslandNavigateError(undefined)
  }
})

test("an island reference writes the server's attributes but uid, ssr and slot-uid, rewrites them on the same element for another component, and connects the islands once", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/island-reference-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual({
    written: [
      {
        component: "#hamur-chunk/islands/vue/Counter",
        library: "vue",
        on: "visible",
        props: stringify({ start: 1 }, "props"),
        persist: "p",
      },
      { component: "#hamur-chunk/islands/solid/Badge", library: "solid", on: "load", props: stringify({}, "props") },
    ],
    swapped: {
      kept: true,
      replaced: false,
      attributes: {
        component: "#hamur-chunk/islands/vue/Toggle",
        library: "vue",
        on: "visible",
        props: stringify({ start: 1 }, "props"),
        persist: "p",
      },
    },
    connects: [true],
  })
})
