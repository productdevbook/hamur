import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import * as adapterIndex from "./index.ts"
import { join } from "node:path"
import type {
  AdapterServerEntry,
  NavigationState,
  RenderContext,
  ResolvedRoute,
  RouterApi,
  Handler,
} from "hamur/adapter"
import { createError, fail, isHamurError, withBase } from "hamur/app"
import { createFetch } from "hamur/server"
import { createAsyncData, locationHref, setNavigateTarget } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import adapter from "./adapter.ts"
import { pendingRuns } from "hamur/adapter"
import type { HtmlProps } from "./context.ts"
import {
  navigateTo,
  Await,
  read,
  DefaultErrorPage,
  Navigate,
  defineLink,
  ErrorBoundary,
  Form,
  Link,
  type LinkProps,
  type LinkSlot,
  showError,
  useAction,
  useAsyncData,
  useCookie,
  useData,
  useError,
  useFetch,
  useForm,
  useHead,
  useLink,
  useNavigation,
  useRoute,
  useRouter,
  useRuntimeConfig,
} from "./index.ts"
import { setResponseStatus, useResolvedPath, useResponseHeader } from "./index.ts"
import { callOnce, clearState, useAsyncDataEntry, useState } from "./index.ts"
import { useHeadSafe, useServerHead, useServerSeoMeta } from "./index.ts"
import { createUseAsyncData, createUseFetch, useLazyAsyncData, useLazyFetch, useMatches } from "./index.ts"
import { ClientOnly, DevOnly } from "./index.ts"
import { Outlet, useLayoutSegment, useLayoutSegments, useMarkdownPage, useOutletContext } from "./index.ts"
import { asyncDataKey, fetchKey } from "hamur/adapter"
import { createAnnouncer, createRouteAnnouncer } from "hamur/adapter"
import {
  createAppContext as makeApp,
  createAsyncData as makeAsyncData,
  createHead as makeHead,
  createState as makeState,
} from "hamur/adapter"
import { useRequestEvent, useRequestFetch, useRequestHeader, useRequestHeaders, useRequestURL } from "./index.ts"
import { hydrate, mount, transitionTargets, update } from "./runtime/client.ts"
import { render as renderMarked, renderComponent } from "./runtime/server.ts"
import { linkBeforeNavigateOf, linkStateOf } from "../../hamur/src/app/link.ts"
import { setNavigationHookTarget } from "../../hamur/src/app/navigation.ts"
import { onBeforeRouteLeave, rerunOnHydrate, useBlocker, usePreventNavigate } from "./index.ts"
import { RERUN_STATE_KEY } from "./context.ts"
import { createFakeDom } from "../../../tests/utils/fake-dom.ts"
import { badge, counter, recordConnects } from "../../../tests/utils/island-reference.ts"
import { inIslandRoot, island } from "./island.ts"
import { appGlobal } from "../../hamur/src/shared/app-id.ts"
import { stringify } from "../../hamur/src/shared/serialize.ts"
import { EXPECTED_SCENARIOS, runScenarios, type TreeName } from "../../../tests/utils/transition-scenarios.ts"

const unmarked = (html: string): string => html.replace(/<!--\/?hamur-(?:page|layout)-->/g, "")
const render = async (ctx: RenderContext) => {
  const result = await renderMarked(ctx)
  return typeof result.body === "string" ? { ...result, body: unmarked(result.body) } : result
}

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

describe("adapter", () => {
  test("describes html", () => {
    expect(adapter.name).toBe("html")
    expect(adapter.extensions).toEqual([".ts", ".js"])
    expect(adapter.peers).toEqual([])
    expect(adapter.jsx).toBeUndefined()
  })
})

describe("render", () => {
  const Page = () => "<h1>Hello</h1>"

  test("returns a string", async () => {
    const result = await render(context([{ id: "index", component: Page }]))
    expect(result.body).toBe("<h1>Hello</h1>")
  })

  test("ignores stream and still returns a string", async () => {
    const result = await render(context([{ id: "index", component: Page }], { stream: true }))
    expect(result.body).toBe("<h1>Hello</h1>")
  })

  test("nests layouts around pages through children and passes props", async () => {
    const Layout = ({ children, title }: HtmlProps) => `<main><h2>${title}</h2>${children}</main>`
    const result = await render(
      context([
        { id: "layout", component: Layout, props: { title: "Docs" } },
        { id: "index", component: Page },
      ]),
    )
    expect(result.body).toBe("<main><h2>Docs</h2><h1>Hello</h1></main>")
  })

  test("passes route and error to components", async () => {
    const Error = ({ error, route }: HtmlProps) => `${route.path} ${(error as { status: number }).status}`
    const result = await render(
      context([{ id: "error", component: Error }], {
        route: route({ path: "/missing" }),
        tree: { components: [{ id: "error", component: Error }], error: { status: 404 } as never },
      }),
    )
    expect(result.body).toBe("/missing 404")
  })

  test("useRoute reads the route of the render context", async () => {
    const Page = () => {
      const { path, params, name } = useRoute()
      return `<p>${name} ${path} ${String(params.slug)}</p>`
    }
    const result = await render(
      context([{ id: "blog", component: Page }], {
        route: route({ name: "blog-slug", path: "/blog/hi", params: { slug: "hi" } }),
      }),
    )
    expect(result.body).toBe("<p>blog-slug /blog/hi hi</p>")
  })

  test("useRoute outside a Hamur app throws", () => {
    expect(() => useRoute()).toThrow("HAMUR_E4501 useRoute() must be used inside a Hamur app")
  })

  test("an entry key changes nothing in the output, since html renders the whole page again", async () => {
    const Template = ({ children }: HtmlProps) => `<section>${children}</section>`
    const output = (key?: string) =>
      render(
        context([
          { id: "template:/t", component: Template, ...(key === undefined ? {} : { key }) },
          { id: "index", component: Page, ...(key === undefined ? {} : { key }) },
        ]),
      ).then((result) => result.body)
    expect(await output("a")).toBe("<section><h1>Hello</h1></section>")
    expect(await output("b")).toBe(await output())
  })

  test("a component that does not return a string fails", async () => {
    const Bad = (() => 42) as never
    await expect(render(context([{ id: "bad", component: Bad }]))).rejects.toThrow(
      'HAMUR_E4502 "bad" must return a string',
    )
  })
})

describe("Link", () => {
  const viewTransitionOf = (markup: string) =>
    markup.match(/data-hamur-view-transition(?:="([^"]*)")?/)?.[1] ??
    (markup.includes("data-hamur-view-transition") ? "" : null)
  test('a javascript: target renders href="#" and a mailto: target is kept', () => {
    expect(Link({ to: "javascript:alert(1)" as string, children: "X" })).toBe(
      '<a href="#" data-hamur-prefetch="hover visible tap">X</a>',
    )
    expect(Link({ to: "mailto:a@b.c", children: "M" })).toBe(
      '<a href="mailto:a@b.c" data-hamur-prefetch="hover visible tap">M</a>',
    )
  })

  test("renders a plain anchor with prefetch data attribute", () => {
    expect(Link({ to: "/about", children: "About" })).toBe(
      '<a href="/about" data-hamur-prefetch="hover visible tap">About</a>',
    )
  })

  test("viewTransition renders data-hamur-view-transition", async () => {
    expect(viewTransitionOf(Link({ to: "/a", viewTransition: true, children: "A" }))).toBe("")
    expect(viewTransitionOf(Link({ to: "/a", viewTransition: { types: ["slide", "fast"] }, children: "A" }))).toBe(
      "slide fast",
    )
    expect(viewTransitionOf(Link({ to: "/a", viewTransition: false, children: "A" }))).toBe("false")
    expect(viewTransitionOf(Link({ to: "/a", children: "A" }))).toBeNull()
  })

  test("pendingClass renders data-hamur-pending-class, nothing by default, the class given otherwise", () => {
    const pendingOf = (markup: string) => markup.match(/data-hamur-pending-class="([^"]*)"/)?.[1] ?? null
    expect(pendingOf(Link({ to: "/a", children: "A" }))).toBeNull()
    expect(pendingOf(Link({ to: "/a", pendingClass: "busy", children: "A" }))).toBe("busy")
    expect(pendingOf(Link({ to: "/a", pendingClass: "", children: "A" }))).toBe("")
  })

  test("replace and prefetch triggers", async () => {
    expect(Link({ to: "/a", replace: true, prefetchOn: "visibility", children: "A" })).toContain(
      'data-hamur-prefetch="visible" data-hamur-replace',
    )
    expect(Link({ to: "/a", prefetchOn: "interaction", children: "A" })).toContain('data-hamur-prefetch="hover"')
    expect(Link({ to: "/a", prefetchOn: { visibility: true, interaction: true }, children: "A" })).toContain(
      'data-hamur-prefetch="hover visible"',
    )
    expect(Link({ to: "/a", prefetch: false, children: "A" })).toContain('data-hamur-prefetch="none"')
    expect(Link({ to: "/a", noPrefetch: true as never, children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
    expect(Link({ to: "/a", prefetch: "hover" as never, children: "A" })).toContain(
      'data-hamur-prefetch="hover visible tap"',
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

  test("forwards other props and escapes them", () => {
    expect(Link({ to: "/a?x=1&y=2", class: 'n"av', children: "A" })).toBe(
      '<a class="n&quot;av" href="/a?x=1&amp;y=2" data-hamur-prefetch="hover visible tap">A</a>',
    )
  })

  test('external renders rel="external" and data-hamur-prefetch="false", so no ancestor turns its prefetch on', () => {
    expect(Link({ to: "/a", external: true, children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="false" rel="external">A</a>',
    )
    expect(Link({ to: "/a", external: true, rel: "nofollow", children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="false" rel="external nofollow">A</a>',
    )
  })

  test('another origin or target="_blank" gets rel="noopener noreferrer" unless rel or noRel is given', () => {
    const relOf = (markup: string) => markup.match(/ rel="([^"]*)"/)?.[1] ?? null
    expect(relOf(Link({ to: "https://x.dev", children: "A" }))).toBe("noopener noreferrer")
    expect(relOf(Link({ to: "/a", target: "_blank", children: "A" }))).toBe("noopener noreferrer")
    expect(relOf(Link({ to: "/a", target: "_blank", rel: "nofollow", children: "A" }))).toBe("nofollow")
    expect(relOf(Link({ to: "https://x.dev", noRel: true, children: "A" }))).toBeNull()
    expect(relOf(Link({ to: "/a", children: "A" }))).toBeNull()
    expect(Link({ to: "/a", target: "_blank", download: true, children: "A" })).toContain('target="_blank" ')
    expect(Link({ to: "/a", target: "_blank", download: true, children: "A" })).toContain(" download")
  })

  test("href is not an alias of to: it is ignored and never reaches the anchor", () => {
    expect(Link({ to: "/a", href: "/b" as never, children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
  })

  test("prefetchedClass and scroll={false} render their attributes and nothing otherwise", () => {
    expect(Link({ to: "/a", prefetchedClass: "ready", scroll: false, keepFocus: true, children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap" data-hamur-prefetched-class="ready" data-hamur-scroll="false" data-hamur-keepfocus="">A</a>',
    )
    expect(Link({ to: "/a", scroll: true, children: "A" })).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
  })

  test("app.trailingSlash: always gives the href the slash form", async () => {
    const Page = () => Link({ to: "/about", children: "A" })
    expect(
      hrefsOf(
        (
          await render(
            context([{ id: "p", component: Page }], { href: (to) => `${typeof to === "string" ? to : "/"}/` }),
          )
        ).body as string,
      ),
    ).toEqual(["/about/"])
  })

  test("a function child gets the LinkSlot and its string is all Link returns; a button navigates", async () => {
    const calls: unknown[][] = []
    const navigator = {
      navigate: (to: unknown, options?: unknown) => void calls.push(["navigate", to, options]),
      prefetch: (to: unknown) => void calls.push(["prefetch", to]),
    }
    let slot!: LinkSlot
    const Page = () =>
      Link({ to: "/b", replace: true, scroll: false, children: (link) => ((slot = link), `<button>Go</button>`) })
    const markup = (
      await render(
        context([{ id: "p", component: Page }], {
          baseURL: "/base/",
          navigator,
          route: route({ path: "/b", matched: [{ name: "b", path: "/b", meta: {} }] }),
        } as Partial<RenderContext>),
      )
    ).body as string
    expect(markup).toBe("<button>Go</button>")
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
    const page = async (Page: () => string, overrides: Partial<RenderContext> = {}) =>
      (await render(context([{ id: "p", component: Page }], overrides))).body as string

    test('app.link.exactActiveClass: on renders class="on" on the exact-active link, and the other defaults stay', async () => {
      const Page = () => Link({ to: "/about", children: "A" })
      expect(await page(Page, { ...here, ...withApp({ exactActiveClass: "on" }) })).toBe(
        '<a class="router-link-active on" aria-current="page" href="/about" data-hamur-prefetch="hover visible tap">A</a>',
      )
      expect(await page(Page, here)).toContain('class="router-link-active router-link-exact-active"')
    })

    test("a Link with no app.link renders what it rendered before", async () => {
      expect(await page(() => Link({ to: "/a", children: "A" }), withApp({}))).toBe(
        '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
      )
    })

    test("app.link.prefetchOn render and prefetchDelay reach every Link without the prop; a prop wins", async () => {
      const app = withApp({ prefetchOn: "render", prefetchDelay: 50 })
      expect(await page(() => Link({ to: "/a", children: "A" }), app)).toBe(
        '<a href="/a" data-hamur-prefetch="render" data-hamur-prefetch-delay="50">A</a>',
      )
      expect(await page(() => Link({ to: "/a", prefetchOn: "tap", prefetchDelay: 0, children: "A" }), app)).toBe(
        '<a href="/a" data-hamur-prefetch="tap">A</a>',
      )
      expect(
        await page(
          () => Link({ to: "/a", prefetchOn: { interaction: true, tap: true }, prefetchDelay: 80, children: "A" }),
          withApp({}),
        ),
      ).toBe('<a href="/a" data-hamur-prefetch="hover tap" data-hamur-prefetch-delay="80">A</a>')
    })

    test("app.link sets pendingClass, prefetchedClass, prefetch and externalRelAttribute; a prop wins", async () => {
      const app = withApp({
        pendingClass: "busy",
        prefetchedClass: "ready",
        prefetch: false,
        externalRelAttribute: "noreferrer",
      })
      expect(await page(() => Link({ to: "/a", children: "A" }), app)).toBe(
        '<a href="/a" data-hamur-prefetch="none" data-hamur-pending-class="busy" data-hamur-prefetched-class="ready">A</a>',
      )
      expect(await page(() => Link({ to: "https://x.dev", children: "A" }), app)).toContain(' rel="noreferrer"')
      expect(
        await page(
          () =>
            Link({ to: "/a", pendingClass: "mine", prefetchOn: "visibility", prefetchedClass: "mine", children: "A" }),
          app,
        ),
      ).toBe(
        '<a href="/a" data-hamur-prefetch="visible" data-hamur-pending-class="mine" data-hamur-prefetched-class="mine">A</a>',
      )
      expect(
        await page(() => Link({ to: "https://x.dev", children: "A" }), withApp({ externalRelAttribute: false })),
      ).not.toContain("rel=")
    })

    test("defineLink sets defaults over app.link and a prop still wins", async () => {
      const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })
      const markup = await page(
        () =>
          `${NavLink({ to: "/about", children: "A" })}${NavLink({ to: "/about", activeClass: "own", children: "B" })}`,
        { ...here, ...withApp({ activeClass: "app", exactActiveClass: "on" }) },
      )
      expect(markup).toContain(
        '<a class="current on" aria-current="page" href="/about" data-hamur-prefetch="visible">A',
      )
      expect(markup).toContain('<a class="own on"')
    })

    test("a MyButtonLink built on useLink gets aria-current and navigates without a document request", async () => {
      const calls: unknown[][] = []
      const navigator = {
        navigate: (to: unknown, options?: unknown) => void calls.push(["navigate", to, options]),
        prefetch: (to: unknown) => void calls.push(["prefetch", to]),
      }
      let slot!: LinkSlot
      const MyButtonLink = (to: string) => (
        (slot = useLink(to, { replace: true })),
        `<a${Object.entries(slot.attrs)
          .map(([name, value]) => ` ${name}="${value}"`)
          .join("")}>Go</a>`
      )
      const markup = await page(() => MyButtonLink("/about"), { ...here, navigator } as Partial<RenderContext>)
      expect(markup).toBe(
        '<a aria-current="page" href="/about" data-hamur-prefetch="hover visible tap" data-hamur-replace="">Go</a>',
      )
      expect(slot).toMatchObject({ href: "/about", active: true, exact: true, pending: false })
      let prevented = false
      await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
      expect(prevented).toBe(true)
      expect(calls).toEqual([["navigate", "/about", { replace: true }]])
    })

    test("useLink reads app.link for its attributes", async () => {
      let slot!: LinkSlot
      await page(() => ((slot = useLink("/b")), ""), withApp({ prefetchOn: "visibility", pendingClass: "busy" }))
      expect(slot.attrs).toEqual({ href: "/b", "data-hamur-prefetch": "visible", "data-hamur-pending-class": "busy" })
    })
  })
})

const at = async (path: string, matched: ResolvedRoute["matched"], query: ResolvedRoute["query"] = {}) => {
  const Page = () =>
    `<div>${Link({ to: "/about", class: "nav", children: "A" })}${Link({ to: "/", children: "B" })}${Link({ to: "/nested", children: "C" })}${Link({ to: "/about?c=1", activeClass: "on", exactActiveClass: "here", ariaCurrentValue: "step", children: "D" })}${Link({ to: "https://example.com/about", children: "E" })}${Link({ to: "/about?c=1#f", "aria-current": "location", children: "F" })}${Link({ to: "/about?c=2", children: "G" })}</div>`
  return (await render(context([{ id: "p", component: Page }], { route: route({ path, matched, query }) })))
    .body as string
}

describe("Form", () => {
  const form = async (props: Parameters<typeof Form>[0], overrides: Partial<RenderContext> = {}) => {
    const Page = () => Form(props, '<input name="title">')
    return String(
      (
        await render(
          context([{ id: "p", component: Page }], {
            route: route({ path: "/todos", fullPath: "/todos?q=1#top" }),
            ...overrides,
          }),
        )
      ).body,
    )
  }

  test("toolname and tooldescription reach the <form> unchanged", async () => {
    expect(await form({ toolname: "search", tooldescription: "Search posts" })).toContain(
      'toolname="search" tooldescription="Search posts"',
    )
  })

  test("action={fn} posts to the page on screen with _fn=<id> as a document post, whatever method says, and :<instance> after the id", async () => {
    const fn = Object.assign(() => undefined, {
      id: "0123456789abcdef",
      url: "/_hamur/fn/0123456789abcdef",
      method: "POST",
    })
    expect(await form({ action: fn, method: "get" } as never)).toBe(
      '<form method="post" action="/todos?q=1&amp;_fn=0123456789abcdef" data-hamur-form="" data-hamur-reload=""><input name="title"></form>',
    )
    expect(await form({ action: fn, instance: 7 }, { baseURL: "/base/" })).toContain(
      'action="/base/todos?q=1&amp;_fn=0123456789abcdef:7"',
    )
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
    await expect(form({ method: "post" } as never)).rejects.toThrow(message)
    await expect(form({ action: "/elsewhere", method: "post" } as never)).rejects.toThrow(message)
  })

  test("renders a plain GET form to the page on screen, without its hash, and marks it for the navigator", async () => {
    expect(await form({})).toBe('<form method="get" action="/todos?q=1" data-hamur-form=""><input name="title"></form>')
  })

  test("the default action and an app path get the base, a route location is already based", async () => {
    expect(await form({}, { baseURL: "/base/" })).toContain('method="get" action="/base/todos?q=1"')
    expect(await form({ action: "/other" }, { baseURL: "/base/" })).toContain('action="/base/other"')
    expect(await form({ action: { name: "blog-slug", params: { slug: "x" } } })).toContain('action="/blog/x"')
  })

  test("scroll, keepFocus and viewTransition become the attributes Link writes", async () => {
    expect(await form({ scroll: false, keepFocus: true, viewTransition: { types: ["slide"] } })).toContain(
      'data-hamur-form="" data-hamur-scroll="false" data-hamur-keepfocus="" data-hamur-view-transition="slide"',
    )
    expect(await form({ scroll: true, keepFocus: false })).not.toMatch(/data-hamur-(scroll|keepfocus|view)/)
  })

  test("encType, replace, reset, reloadDocument, refresh and restore become the attributes the navigator reads", async () => {
    expect(
      await form({
        encType: "multipart/form-data",
        replace: true,
        reset: true,
        reloadDocument: true,
        refresh: false,
        restore: false,
      }),
    ).toBe(
      '<form method="get" action="/todos?q=1" enctype="multipart/form-data" data-hamur-form="" data-hamur-replace="" data-hamur-reset="" data-hamur-reload="" data-hamur-refresh="false" data-hamur-restore="false"><input name="title"></form>',
    )
    expect(await form({ refresh: true, restore: true })).not.toMatch(
      /data-hamur-(replace|reset|reload|refresh|restore)/,
    )
  })

  test("other attributes are escaped, and a form outside an app keeps the action out", () => {
    expect(Form({ class: 'a"b', id: "f" })).toBe(
      '<form class="a&quot;b" id="f" method="get" data-hamur-form=""></form>',
    )
  })
})

describe("useAction", () => {
  const sent: unknown[] = []
  const add = Object.assign(
    async (input: string, init?: { signal?: AbortSignal }) => (
      sent.push([input, init?.signal instanceof AbortSignal]),
      `added ${input}`
    ),
    { id: "x", url: "/_hamur/fn/x", method: "POST" as const },
  ) as unknown as Handler<string, string>
  let action!: ReturnType<typeof useAction<string, string>>
  const Probe = () => {
    action = useAction(add, { initial: "none" })
    return `<p>${action.state} ${action.pending} ${String(action.error)}</p>`
  }
  const body = async (ctx: RenderContext) => String((await render(ctx)).body)

  test("useAction returns an object with its initial state, not pending, with no error, and subscribe", async () => {
    expect(await body(context([{ id: "p", component: Probe }]))).toBe("<p>none false undefined</p>")
    expect(typeof action.subscribe).toBe("function")
  })

  test("a value, a fail() and an error of a handler post are state, failure and error, for the function and instance it was for", async () => {
    const save = Object.assign(
      async (input: string) => (input === "no" ? fail(422, { reason: "no" }) : `saved ${input}`),
      { id: "save", url: "/_hamur/fn/save", method: "POST" as const },
    ) as unknown as Handler<string, string>
    const Shown = (instance?: string) => () => {
      const result = useAction(save, instance === undefined ? {} : { instance })
      return `<p>${JSON.stringify({ state: result.state ?? null, failure: result.failure ? { status: result.failure.status, data: result.failure.data } : null, error: result.error?.message ?? null })}</p>`
    }
    const shown = async (handlerState: unknown, instance?: string) =>
      (
        await body(
          context([{ id: "p", component: Shown(instance) }], {
            payload: { handlerState },
            app: {} as AppContext,
          } as Partial<RenderContext>),
        )
      ).replaceAll("&quot;", '"')
    expect(await shown({ id: "save", value: "saved a" })).toBe('<p>{"state":"saved a","failure":null,"error":null}</p>')
    expect(await shown({ id: "save", failure: { status: 422, data: { reason: "no" } } })).toContain(
      '"failure":{"status":422,"data":{"reason":"no"}}',
    )
    expect(await shown({ id: "save", error: { status: 500, message: "boom" } })).toContain('"error":"boom"')
    expect(await shown({ id: "other", value: "x" })).toContain('"state":null')
    expect(await shown({ id: "save", instance: "7", value: "x" })).toContain('"state":null')
    expect(await shown({ id: "save", value: "x" }, "7")).toContain('"state":null')
    expect(await shown({ id: "save", instance: "7", value: "x" }, "7")).toContain('"state":"x"')
  })

  test("run keeps a fail() as failure, with no error and no refresh, and the next run clears it; an instance has its own store", async () => {
    const calls: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => void calls.push("refresh"),
    }
    const app = {} as AppContext
    const save = Object.assign(
      async (input: string) => (input === "no" ? fail(422, { reason: "no" }) : `saved ${input}`),
      { id: "save", url: "/_hamur/fn/save", method: "POST" as const },
    ) as unknown as Handler<string, string>
    let plain!: ReturnType<typeof useAction<string, string>>
    let other!: ReturnType<typeof useAction<string, string>>
    const Both = () => ((plain = useAction(save)), (other = useAction(save, { instance: "7" })), "")
    await body(context([{ id: "p", component: Both }], { navigator, app } as Partial<RenderContext>))
    await plain.run("no")
    expect(plain.failure).toEqual(fail(422, { reason: "no" }))
    expect(plain.error).toBeUndefined()
    expect(plain.state).toBeUndefined()
    expect(other.failure).toBeUndefined()
    expect(calls).toEqual([])
    await plain.run("a")
    expect(plain.failure).toBeUndefined()
    expect(plain.state).toBe("saved a")
  })

  test("run calls the function, refreshes the route's data, tells subscribers, and the next render keeps the state", async () => {
    const calls: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => void calls.push("refresh"),
    }
    sent.length = 0
    const app = {} as AppContext
    await body(context([{ id: "p", component: Probe }], { navigator, app } as Partial<RenderContext>))
    let heard = 0
    const stop = action.subscribe(() => void heard++)
    expect(await action.run("a")).toBe("added a")
    stop()
    expect(sent).toEqual([["a", true]])
    expect(calls).toEqual(["refresh"])
    expect(heard).toBe(3)
    expect(await body(context([{ id: "p", component: Probe }], { navigator, app } as Partial<RenderContext>))).toBe(
      "<p>added a false undefined</p>",
    )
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
    const app = {} as AppContext
    let captured!: ReturnType<typeof useAction<string, string>>
    const using = (fn: Handler<string, string>, options: { refresh?: boolean }) =>
      body(
        context([{ id: "p", component: () => ((captured = useAction(fn, options)), "<p></p>") }], {
          navigator,
          app,
        } as Partial<RenderContext>),
      )
    const result = () => captured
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

  test("the Form writes no data-pending; the navigator sets it", () => {
    expect(Form({})).not.toContain("data-pending")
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
  const attributes = (fields: object) =>
    Object.entries(fields)
      .filter(([, value]) => value !== undefined && value !== false)
      .map(([name, value]) => `${name}="${value}"`)
      .join(" ")
  const Signup = () => {
    const form = useForm(signup)
    return `<form><input ${attributes(form.fields.email!.as("email"))}><i>${form.pending} ${form.fields.email!.issues().length}</i></form>`
  }
  const body = async (ctx: RenderContext) => String((await render(ctx)).body)

  test("after a failed post the field carries aria-invalid and the posted value", async () => {
    expect(await body(context([{ id: "signup", component: Signup }], { payload: failed }))).toBe(
      '<form><input name="email" type="email" value="kept" aria-invalid="true"><i>false 1</i></form>',
    )
  })

  test("a page with no result renders plain fields", async () => {
    expect(await body(context([{ id: "signup", component: Signup }]))).toBe(
      '<form><input name="email" type="email"><i>false 0</i></form>',
    )
  })

  test("outside a Hamur app useForm throws", () => {
    expect(() => useForm(signup)).toThrow("HAMUR_E4501 useForm() must be used inside a Hamur app")
  })
})

describe("the router refresh", () => {
  let router!: RouterApi
  const Probe = () => {
    router = useRouter()
    const navigation = useNavigation()
    return `<p>${router.revalidation} ${navigation.revalidation ?? "idle"}</p>`
  }
  const body = async (ctx: RenderContext) => String((await render(ctx)).body)

  test("on the server useRouter().refresh() resolves and revalidation and useNavigation are idle", async () => {
    expect(await body(context([{ id: "p", component: Probe }]))).toBe("<p>idle idle</p>")
    expect(await router.refresh()).toBeUndefined()
  })

  test("with a navigator refresh() calls it and revalidation reads its state when accessed", async () => {
    const calls: string[] = []
    let state: NavigationState = { state: "idle", revalidation: "loading", pending: false }
    const navigator = { get: () => state, subscribe: () => () => {}, refresh: async () => void calls.push("refresh") }
    expect(await body(context([{ id: "p", component: Probe }], { navigator } as Partial<RenderContext>))).toBe(
      "<p>loading loading</p>",
    )
    await router.refresh()
    expect(calls).toEqual(["refresh"])
    state = { state: "idle", pending: false }
    expect(router.revalidation).toBe("idle")
  })
})

describe("useNavigation pending", () => {
  const Probe = () => {
    const navigation = useNavigation()
    return `<p>${navigation.state} ${navigation.pending}</p>`
  }
  const body = async (ctx: RenderContext) => String((await render(ctx)).body)
  const navigator = (pending: boolean) => ({
    get: (): NavigationState => ({ state: "loading", pending }),
    subscribe: () => () => {},
  })

  test("exposes pending from the navigator state, false when there is no navigator", async () => {
    expect(
      await body(context([{ id: "p", component: Probe }], { navigator: navigator(true) } as Partial<RenderContext>)),
    ).toBe("<p>loading true</p>")
    expect(
      await body(context([{ id: "p", component: Probe }], { navigator: navigator(false) } as Partial<RenderContext>)),
    ).toBe("<p>loading false</p>")
    expect(await body(context([{ id: "p", component: Probe }]))).toBe("<p>idle false</p>")
  })

  test("reading pending counts as a read on the navigator's state; reading state alone does not", async () => {
    const Phase = () => `<p>${useNavigation().state}</p>`
    const seen = { read: false }
    const state = Object.defineProperty({ state: "loading" } as NavigationState, "pending", {
      enumerable: true,
      get() {
        seen.read = true
        return true
      },
    })
    const at = { navigator: { get: () => state, subscribe: () => () => {} } } as Partial<RenderContext>
    expect(await body(context([{ id: "p", component: Phase }], at))).toBe("<p>loading</p>")
    expect(seen.read).toBe(false)
    expect(await body(context([{ id: "p", component: Probe }], at))).toBe("<p>loading true</p>")
    expect(seen.read).toBe(true)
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
  const shown = (current: { id: number }) => () => `<p>${useAsyncData(post, current).data?.title}</p>`
  const app = (asyncData = createAsyncData({ ssr: true })) => ({
    asyncData,
    app: { asyncData } as unknown as AppContext,
  })
  const body = async (ctx: RenderContext) => String((await render(ctx)).body)
  beforeEach(() => void (calls.length = 0))

  test("two components with the same input make one call, and the payload key is asyncDataKey(fn, input)", async () => {
    const { asyncData, app: appContext } = app()
    const Layout = ({ children }: HtmlProps) => `<main>${shown({ id: 1 })()}${children}</main>`
    expect(
      await body(
        context(
          [
            { id: "l", component: Layout },
            { id: "p", component: shown({ id: 1 }) },
          ],
          { app: appContext },
        ),
      ),
    ).toBe("<main><p>post 1</p><p>post 1</p></main>")
    expect(calls).toEqual(['getPost {"id":1} true'])
    expect(Object.keys(asyncData.dump())).toEqual([asyncDataKey(post, { id: 1 })])
  })

  test("a changed input fetches and keys anew", async () => {
    const { asyncData, app: appContext } = app()
    await body(context([{ id: "p", component: shown({ id: 1 }) }], { app: appContext }))
    await body(context([{ id: "p", component: shown({ id: 2 }) }], { app: appContext }))
    expect(calls).toEqual(['getPost {"id":1} true', 'getPost {"id":2} true'])
    expect(Object.keys(asyncData.dump()).sort()).toEqual(
      [asyncDataKey(post, { id: 1 }), asyncDataKey(post, { id: 2 })].sort(),
    )
  })

  test("a getter input is read again on every render", async () => {
    const { app: appContext } = app()
    let id = 1
    const Page = () => `<p>${useAsyncData(post, () => ({ id })).data?.title}</p>`
    expect(await body(context([{ id: "p", component: Page }], { app: appContext }))).toBe("<p>post 1</p>")
    id = 2
    expect(await body(context([{ id: "p", component: Page }], { app: appContext }))).toBe("<p>post 2</p>")
  })

  test("the entry hydrates from the payload with no second call", async () => {
    const asyncData = createAsyncData({
      initial: { [asyncDataKey(post, { id: 1 })]: { data: { title: "from payload" } } },
    })
    expect(
      await body(context([{ id: "p", component: shown({ id: 1 }) }], { app: { asyncData } as unknown as AppContext })),
    ).toBe("<p>from payload</p>")
    expect(calls).toEqual([])
  })

  test("no input with options: the second argument is the input, never the options", async () => {
    const { asyncData, app: appContext } = app()
    const Page = () => `<p>${useAsyncData(list, undefined, { lazy: true }).data?.join(",")}</p>`
    expect(await body(context([{ id: "p", component: Page }], { app: appContext }))).toBe("<p>a,b</p>")
    expect(calls).toEqual(["list undefined true"])
    expect(asyncData.isLazy(asyncDataKey(list))).toBe(true)
  })

  test("useLazyAsyncData and createUseAsyncData take the handler form, and useAsyncDataEntry reads it by (fn, input)", async () => {
    const { asyncData, app: appContext } = app()
    const useShort = createUseAsyncData({ default: () => ({ title: "wait" }) })
    const Page = () => {
      const lazy = useLazyAsyncData(post, { id: 1 })
      const short = useShort(post, { id: 2 })
      const entry = useAsyncDataEntry(post, { id: 1 })
      return `<p>${lazy.data?.title} ${short.data?.title} ${entry.data?.title}</p>`
    }
    await body(context([{ id: "p", component: Page }], { app: appContext }))
    expect(asyncData.isLazy(asyncDataKey(post, { id: 1 }))).toBe(true)
    expect(asyncData.isLazy(asyncDataKey(post, { id: 2 }))).toBe(false)
    expect(await body(context([{ id: "p", component: Page }], { app: appContext }))).toBe("<p>post 1 post 2 post 1</p>")
  })

  test("input and data are inferred from fn, and a wrong input is a type error", () => {
    const typed = () => {
      const { data } = useAsyncData(post, { id: 1 })
      const same: CookieEqual<typeof data, { title: string } | undefined> = true
      const withGetter = useAsyncData(post, () => ({ id: 1 }))
      const none = useAsyncData(list)
      const lazy = useLazyAsyncData(post, { id: 1 })
      const wrong = () => {
        // @ts-expect-error id is a number
        useAsyncData(post, { id: "1" })
        // @ts-expect-error list takes no input
        useAsyncData(list, { lazy: true })
        // @ts-expect-error the handler returns { title }, not a number
        const title: number = useAsyncData(post, { id: 1 }).data?.title
        return title
      }
      return [same, withGetter, none, lazy, wrong]
    }
    expect(typeof typed).toBe("function")
  })
})

describe("useCookie", () => {
  test("reads the request cookie and writes through the app's jar", async () => {
    const jar = new Map([["theme", "night"]])
    const cookies = {
      get: (name: string) => jar.get(name),
      set: (name: string, value: string | undefined) =>
        void (value === undefined ? jar.delete(name) : jar.set(name, value)),
      subscribe: () => () => {},
    }
    const Page = () => {
      const theme = useCookie("theme")
      const before = theme.value
      theme.value = "day"
      return `<p>${before} ${theme.value}</p>`
    }
    const result = await render(
      context([{ id: "page", component: Page }], { app: { cookies } as unknown as AppContext }),
    )
    expect(result.body).toBe("<p>night day</p>")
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
    const Page = () => {
      const prefs = useCookie<{ theme: string }>("prefs")
      const missing = useCookie("missing", { default: () => ({ n: 0 }) })
      return `<p>${prefs.value?.theme} ${missing.value.n}</p>`
    }
    expect((await render(context([{ id: "page", component: Page }], { app }))).body).toBe("<p>dark 0</p>")
  })

  test("the value is T | undefined without default and T with it", () => {
    const typed = () => {
      const plain = useCookie<{ n: number }>("a").value
      const withDefault = useCookie<{ n: number }>("a", { default: () => ({ n: 0 }) }).value
      const raw = useCookie("a").value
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
    const Page = () => {
      const config = useRuntimeConfig()
      return `<p>${config.public.site} ${config.app.baseURL} ${config.app.buildAssetsDir}</p>`
    }
    const app = {
      config: { public: { site: "x" }, runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_hamur/" } },
    } as never
    expect((await render(context([{ id: "page", component: Page }], { app }))).body).toBe("<p>x /base/ /_hamur/</p>")
  })
})

describe("useAsyncData", () => {
  test("the server renders again once the handler settled and runs it once", async () => {
    const calls: string[] = []
    const asyncData = createAsyncData({ ssr: true })
    const Page = () => {
      const result = useAsyncData("a", async () => (calls.push("a"), "A"), { default: () => "none" })
      return `<p>${result.data} ${result.status}</p>`
    }
    const result = await render(
      context([{ id: "page", component: Page }], { app: { asyncData } as unknown as AppContext }),
    )
    expect(result.body).toBe("<p>A success</p>")
    expect(calls).toEqual(["a"])
    expect(asyncData.dump()).toEqual({ a: { data: "A" } })
  })

  test("hydrate runs the page function only when the payload has $deferred, then paints the deferred run's data", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/hydrate-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual({
      plain: { afterHydrate: { runs: 0, html: "<p>server markup</p>" }, runs: 0, html: "<p>server markup</p>" },
      deferred: { afterHydrate: { runs: 1, html: "<p>server markup</p>" }, runs: 2, html: "<p>success 42</p>" },
    })
  })

  test("a navigation keeps the first page's document, which names no component, until the next one's files load, and a component that throws then shows the error page", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/document-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual({
      seen: ["server markup", "<main><p>old</p></main>", "<main><aside>alert</aside></main>"],
      errors: ["broken"],
    })
  })

  test("the server waits for a lazy entry and dumps it", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Page = () => {
      const result = useAsyncData("lazy", async () => "slow", { lazy: true, default: () => "none" })
      return `<p>${result.status} ${result.data}</p>`
    }
    const result = await render(
      context([{ id: "page", component: Page }], { app: { asyncData } as unknown as AppContext }),
    )
    expect(result.body).toBe("<p>success slow</p>")
    expect(asyncData.dump()).toEqual({ lazy: { data: "slow" } })
  })

  test("a handler that throws synchronously renders its error on the server and the render completes", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Page = () => {
      const result = useAsyncData("bad", () => {
        throw new Error("sync")
      })
      return `<p>${result.status} ${(result.error as Error | undefined)?.message}</p>`
    }
    const result = await render(
      context([{ id: "page", component: Page }], { app: { asyncData } as unknown as AppContext }),
    )
    expect(result.body).toBe("<p>error sync</p>")
  })

  test("a getter key is read on every render", async () => {
    const asyncData = createAsyncData({ initial: { "post:a": { data: "A" }, "post:b": { data: "B" } } })
    let slug = "a"
    const Page = () =>
      `<p>${
        useAsyncData(
          () => `post:${slug}`,
          async () => slug.toUpperCase(),
        ).data
      }</p>`
    const app = { asyncData } as unknown as AppContext
    expect((await render(context([{ id: "page", component: Page }], { app }))).body).toBe("<p>A</p>")
    slug = "b"
    expect((await render(context([{ id: "page", component: Page }], { app }))).body).toBe("<p>B</p>")
  })
})

describe("useFetch in the browser", () => {
  test("a paint with another key aborts the pending run of the last one; execute fetches an immediate: false entry; two keys settling apart are fetched once each; a draft page painted again with other data runs no handler, and shows what is put into an entry that never ran", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/async-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual({
      causes: {
        k: ["initial", "refresh:manual", "refresh:manual", "refresh:hook", "refresh:hook"],
        j: ["initial", "refresh:hook"],
      },
      first: "<p>pending idle</p>",
      aborted: ["/slow/a true", "/slow/b false"],
      executed: "success",
      requests: 3,
      same: true,
      two: { shown: "<p>success success</p>", requests: ["/a", "/b"] },
      draft: [
        ["<p>Old, stored 1</p>", 1],
        ["<p>New, typed</p>", 1],
        ["<p>Next, stored 2</p>", 2],
      ],
      idle: "<p>typed</p>",
      handlerFirst: { calls: [1, 2], keys: 2 },
      handlerKeyed: { refreshed: [2, 3], keys: true, shown: "<p>post 3</p>" },
    })
  })

  test("useFetch takes immediate and dedupe", () => {
    const typed = () => useFetch("/x", { immediate: false, dedupe: "defer" })
    // @ts-expect-error dedupe is "cancel" or "defer"
    const wrong = () => useFetch("/x", { dedupe: "later" })
    expect([typed, wrong].every((fn) => typeof fn === "function")).toBe(true)
  })
})

const BASED_HREFS = ["/base/about", "/base/", "https://example.com/x", "?page=2", "#top"]

const hrefsOf = (body: string) => [...body.matchAll(/href="([^"]*)"/g)].map((match) => match[1])

describe("baseURL", () => {
  test("Link resolves a named route through the context href, under baseURL, and marks it active on that route", async () => {
    const Page = () => Link({ to: { name: "blog-slug", params: { slug: "x" } }, children: "Post" })
    expect(hrefsOf((await render(context([{ id: "p", component: Page }], {}))).body as string)).toEqual(["/blog/x"])
    expect(
      hrefsOf((await render(context([{ id: "p", component: Page }], { baseURL: "/base/" }))).body as string),
    ).toEqual(["/base/blog/x"])
    expect(
      (
        await render(
          context([{ id: "p", component: Page }], {
            baseURL: "/base/",
            route: route({ name: "blog-slug", path: "/blog/x", params: { slug: "x" } }),
          }),
        )
      ).body as string,
    ).toContain('aria-current="page"')
  })

  test("Link puts app paths under baseURL and leaves absolute, ?- and #-only targets alone", async () => {
    const Page = () =>
      Link({ to: "/about", children: "About" }) +
      Link({ to: "/", children: "Home" }) +
      Link({ to: "https://example.com/x", children: "Ext" }) +
      Link({ to: "?page=2", children: "Query" }) +
      Link({ to: "#top", children: "Hash" })
    expect(
      hrefsOf((await render(context([{ id: "p", component: Page }], { baseURL: "/base/" }))).body as string),
    ).toEqual(BASED_HREFS)
  })

  test("Link outside a render keeps the path as given", () => {
    expect(Link({ to: "/about", children: "About" })).toContain('href="/about"')
  })
})

describe("Link state", () => {
  const Page = () =>
    Link({ to: "/b", state: { from: "list" }, children: "B" }) +
    Link({ to: "/c", children: "C" }) +
    Link({ to: "/d", state: { from: "grid" }, children: "D" }) +
    Link({ to: "/b", state: { from: "again" }, children: "B2" })

  const anchorsOf = (html: string) =>
    [...html.matchAll(/href="([^"]*)" data-hamur-prefetch="hover visible tap" data-hamur-link="(\d+)"/g)].map(
      (match) => {
        const attributes = new Map([
          ["href", match[1]!],
          ["data-hamur-link", match[2]!],
        ])
        return {
          getAttribute: (name: string) => attributes.get(name) ?? null,
          removeAttribute: (name: string) => void attributes.delete(name),
          attributes,
        }
      },
    )
  const page = (component: () => string) => {
    let anchors: ReturnType<typeof anchorsOf> = []
    const root = {
      set innerHTML(html: string) {
        anchors = anchorsOf(html)
      },
      querySelector: () => anchors[0] ?? null,
      querySelectorAll: () => anchors,
    }
    const head = { push: () => ({ dispose() {} }), apply() {} }
    const ctx = {
      ...context([{ id: "index", component }]),
      head,
      root,
      setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
      navigator: {},
    } as never
    return { ctx, anchors: () => anchors, setAnchors: (next: ReturnType<typeof anchorsOf>) => void (anchors = next) }
  }

  test("the server writes the occurrence of each state's href, never the state", async () => {
    const body = (await render(context([{ id: "p", component: Page }]))).body as string
    expect(body).toContain('href="/b" data-hamur-prefetch="hover visible tap" data-hamur-link="0"')
    expect(body).toContain('href="/d" data-hamur-prefetch="hover visible tap" data-hamur-link="0"')
    expect(body).toContain('href="/b" data-hamur-prefetch="hover visible tap" data-hamur-link="1"')
    expect(body).not.toContain("list")
  })

  test("a paint keeps each state for its anchor with setLinkState and removes the attribute; hydrate finds them in the server's HTML", async () => {
    const shown = page(Page)
    update(shown.ctx)
    expect(shown.anchors().map((anchor) => [linkStateOf(anchor), anchor.attributes.has("data-hamur-link")])).toEqual([
      [{ from: "list" }, false],
      [{ from: "grid" }, false],
      [{ from: "again" }, false],
    ])
    shown.setAnchors(anchorsOf((await render(context([{ id: "p", component: Page }]))).body as string))
    await hydrate(shown.ctx)
    expect(shown.anchors().map((anchor) => linkStateOf(anchor))).toEqual([
      { from: "list" },
      { from: "grid" },
      { from: "again" },
    ])
  })

  test("an onBeforeNavigate with no state is written as data-hamur-link, kept with setLinkState and removed from the anchor", async () => {
    const seen: unknown[] = []
    const Only = () => Link({ to: "/e", onBeforeNavigate: (nav: unknown) => void seen.push(nav), children: "E" })
    expect((await render(context([{ id: "p", component: Only }]))).body as string).toContain(
      'href="/e" data-hamur-prefetch="hover visible tap" data-hamur-link="0"',
    )
    const shown = page(Only)
    update(shown.ctx)
    const [anchor] = shown.anchors()
    expect(anchor!.attributes.has("data-hamur-link")).toBe(false)
    expect(linkStateOf(anchor!)).toBeUndefined()
    linkBeforeNavigateOf(anchor!)!({ cancel() {} } as never)
    expect(seen).toHaveLength(1)
  })

  test("hydrate matches by href, not by anchor order, and leaves an anchor the client render does not know without state", async () => {
    const server = () =>
      Link({ to: "/x", state: { only: "server" }, children: "X" }) +
      Link({ to: "/d", state: { from: "grid" }, children: "D" })
    const client = () => Link({ to: "/d", state: { from: "grid" }, children: "D" })
    const shown = page(client)
    shown.setAnchors(anchorsOf((await render(context([{ id: "p", component: server }]))).body as string))
    await hydrate(shown.ctx)
    expect(shown.anchors().map((anchor) => linkStateOf(anchor) ?? null)).toEqual([null, { from: "grid" }])
  })
})

describe("registrations during a client render", () => {
  test("last until the next paint: a repaint or the next page removes those of the page before", () => {
    const live = { guards: 0, blockers: 0 }
    setNavigationHookTarget({
      onBeforeNavigate: () => () => {},
      onNavigate: () => () => {},
      onAfterNavigate: () => () => {},
      currentRoute: route({ key: "k" } as Partial<ResolvedRoute>),
      block: () => (live.blockers++, () => void live.blockers--),
      routeGuard: () => (live.guards++, () => void live.guards--),
    })
    try {
      const Guarded = () => {
        onBeforeRouteLeave(() => true)
        usePreventNavigate(() => false)
        useBlocker(() => false)
        return ""
      }
      const root = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }
      const head = { push: () => ({ dispose() {} }), apply() {} }
      const ctx = (component: () => string) =>
        ({
          ...context([{ id: "index", component }]),
          head,
          root,
          setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
          navigator: {},
        }) as never
      update(ctx(Guarded))
      expect(live).toEqual({ guards: 1, blockers: 2 })
      update(ctx(Guarded))
      expect(live).toEqual({ guards: 1, blockers: 2 })
      update(ctx(() => ""))
      expect(live).toEqual({ guards: 0, blockers: 0 })
    } finally {
      setNavigationHookTarget(undefined)
    }
  })
})

describe("fullPath", () => {
  test("useRoute carries path, query and hash", async () => {
    const Page = () => `<p>${useRoute().fullPath}</p>`
    const result = await render(
      context([{ id: "index", component: Page }], { route: route({ path: "/a", fullPath: "/a?x=1#h" }) }),
    )
    expect(result.body).toBe("<p>/a?x=1#h</p>")
  })
})

describe("useRouter", () => {
  test("on the server navigating throws and prefetch does nothing", async () => {
    let router!: ReturnType<typeof useRouter>
    const Page = () => {
      router = useRouter()
      return ""
    }
    await render(context([{ id: "index", component: Page }]))
    expect(() => router.navigate("/x")).toThrow("useRouter() navigates only in the browser")
    expect(() => router.back()).toThrow("useRouter() navigates only in the browser")
    expect(() => router.forward()).toThrow("useRouter() navigates only in the browser")
    expect(() => router.replace("/x")).toThrow("useRouter() navigates only in the browser")
    await expect(router.prefetch("/x")).resolves.toEqual({ type: "skipped" })
  })

  test("in the browser calls go to the navigator with app paths under baseURL", async () => {
    const calls: unknown[][] = []
    const navigator = {
      navigate: (...args: unknown[]) => calls.push(["navigate", ...args]),
      replace: (...args: unknown[]) => calls.push(["replace", ...args]),
      prefetch: (...args: unknown[]) => calls.push(["prefetch", ...args]),
      back: () => calls.push(["back"]),
      forward: () => calls.push(["forward"]),
    }
    let router!: ReturnType<typeof useRouter>
    const Page = () => {
      router = useRouter()
      return ""
    }
    await render(
      context([{ id: "index", component: Page }], { baseURL: "/base/", navigator } as Partial<RenderContext>),
    )
    router.navigate("/about", { replace: true })
    router.replace("/x")
    router.prefetch("/y")
    router.back()
    router.forward()
    expect(calls).toEqual([
      ["navigate", "/base/about", { replace: true }],
      ["replace", "/base/x", undefined],
      ["prefetch", "/base/y"],
      ["back"],
      ["forward"],
    ])
  })
})

describe("useNavigation", () => {
  const Page = () => `<p>Navigation: ${useNavigation().state}</p>`
  const painted = () => {
    const root = { innerHTML: "" }
    const head = { push: () => ({ dispose() {} }), apply() {} }
    const navigator = { get: () => ({ state: "loading" as const }) }
    return {
      root,
      ctx: {
        ...context([{ id: "index", component: Page }]),
        head,
        root,
        setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
        navigator,
      } as never,
    }
  }

  test("update paints idle although the navigator is still loading: the paint completes the navigation", () => {
    const { root, ctx } = painted()
    update(ctx)
    expect(root.innerHTML).toBe("<p>Navigation: idle</p>")
  })

  test("mount reads what the navigator says", async () => {
    const { root, ctx } = painted()
    await mount(ctx)
    expect(root.innerHTML).toBe("<p>Navigation: loading</p>")
  })
})

describe("Await (10 section 2.5)", () => {
  const fulfilled = <T>(value: T) => Object.assign(Promise.resolve(value), { status: "fulfilled", value })
  const rejected = (reason: unknown) => {
    const promise = Promise.reject(reason)
    promise.catch(() => {})
    return Object.assign(promise, { status: "rejected", reason })
  }
  const slots = {
    fallback: "<i>loading</i>",
    then: (value: string) => `<b>${value}</b>`,
    error: (error: Error) => `<u>${error.message}</u>`,
  }

  test("is exported", () => {
    expect(typeof Await).toBe("function")
  })

  test("a pending value gives the fallback", () => {
    expect(Await(new Promise<string>(() => {}), slots)).toBe("<i>loading</i>")
  })

  test("a settled value gives then()", () => {
    expect(Await(fulfilled("ready"), slots)).toBe("<b>ready</b>")
  })

  test("a rejection gives error(), and throws to the nearest ErrorBoundary without it", () => {
    expect(Await(rejected(new Error("Internal Server Error")), slots)).toBe("<u>Internal Server Error</u>")
    expect(() => Await(rejected(new Error("kaboom")), { then: slots.then })).toThrow("kaboom")
  })

  test("a plain value renders as a fulfilled one", () => {
    expect(Await("now", slots)).toBe("<b>now</b>")
  })
})

describe("ErrorBoundary on the server", () => {
  test("with the app's maskError the fallback gets the masked error, and an app's HamurError as thrown", async () => {
    const seen: unknown[] = []
    const app = {
      maskError: (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 })),
    } as unknown as AppContext
    const guard = (thrown: Error) =>
      ErrorBoundary({
        children: () => {
          throw thrown
        },
        fallback: ({ error }) => (seen.push(error), `<p>Caught: ${(error as Error).message}</p>`),
      })
    const Page = () => guard(new Error("kaboom")) + guard(createError({ status: 418, message: "teapot" }))
    const { body } = await render(context([{ id: "index", component: Page }], { app }))
    expect(body).toBe("<p>Caught: Internal Server Error</p><p>Caught: teapot</p>")
    expect(seen.every((error) => error instanceof Error)).toBe(true)
  })
})

describe("ErrorBoundary around an inner level", () => {
  const pushed: unknown[] = []
  const head = { push: (input: unknown) => (pushed.push(input), { dispose() {} }), apply() {} }
  const Throws = () => {
    useHead({ title: "page" })
    throw new Error("lay kaboom")
  }
  const tree = (layout: (props: HtmlProps) => string) => [
    { id: "layout", component: layout },
    { id: "page", component: Throws },
  ]

  test("a layout's boundary renders the fallback inside the layout and drops the page's head input", async () => {
    pushed.length = 0
    const Layout = (props: HtmlProps) => {
      useHead({ title: "layout" })
      return `<div>${ErrorBoundary({ children: () => props.children ?? "", fallback: ({ error }) => `<p>Layout caught: ${(error as Error).message}</p>` })}</div>`
    }
    const { body } = await render(context(tree(Layout), { head: head as never }))
    expect(body).toBe("<div><p>Layout caught: lay kaboom</p></div>")
    expect(pushed).toEqual([{ title: "layout" }])
  })

  test("a layout that destructures children gets the same boundary", async () => {
    pushed.length = 0
    const Layout = ({ children }: HtmlProps) => {
      useHead({ title: "layout" })
      return `<div>${ErrorBoundary({ children: () => children ?? "", fallback: ({ error }) => `<p>Layout caught: ${(error as Error).message}</p>` })}</div>`
    }
    const { body } = await render(context(tree(Layout), { head: head as never }))
    expect(body).toBe("<div><p>Layout caught: lay kaboom</p></div>")
    expect(pushed).toEqual([{ title: "layout" }])
  })

  test("destructured children read like a string once the page renders: interpolated, as a return value, with string methods", async () => {
    const Page = () => "<p> page </p>"
    const pair = (layout: (props: HtmlProps) => string) =>
      render(
        context([
          { id: "layout", component: layout },
          { id: "page", component: Page },
        ]),
      )
    expect((await pair(({ children }) => `<div>${children}</div>`)).body).toBe("<div><p> page </p></div>")
    expect((await pair(({ children }) => children as unknown as string)).body).toBe("<p> page </p>")
    expect((await pair(({ children }) => `<div>${String(children).trim().length}</div>`)).body).toBe("<div>48</div>")
    expect((await pair(({ children }) => `<div>${JSON.stringify(children)}</div>`)).body).toBe(
      '<div>"<p> page </p>"</div>',
    )
    expect(
      (
        await pair(
          ({ children }) =>
            `<div>${children === "x" ? "x" : String(children) === "<!--hamur-page--><p> page </p><!--/hamur-page-->" ? "same" : "no"}</div>`,
        )
      ).body,
    ).toBe("<div>same</div>")
    expect((await pair(({ children }) => `<div>${children}${children}</div>`)).body).toBe(
      "<div><p> page </p><p> page </p></div>",
    )
  })

  test("a layout that interpolates children without a boundary fails the render", async () => {
    const Layout = ({ children }: HtmlProps) => `<div>${children}</div>`
    await expect(render(context(tree(Layout), { head: head as never }))).rejects.toThrow("lay kaboom")
  })

  test("a layout that never reads children does not call the page", async () => {
    let called = 0
    const Layout = () => "<div>layout only</div>"
    const Page = () => (called++, "<p>page</p>")
    const { body } = await render(
      context([
        { id: "layout", component: Layout },
        { id: "page", component: Page },
      ]),
    )
    expect(body).toBe("<div>layout only</div>")
    expect(called).toBe(0)
  })

  test("a page rendered through children reads its own data and that of its layout", async () => {
    const Layout = ({ children }: HtmlProps) => `<div>${children}</div>`
    const above = { user: read(() => "") }
    const own = { post: read(() => "") }
    const Page = () => `<p>${String(useData(own).post)} ${String(useData(above).user)}</p>`
    const { body } = await render(
      context(
        [
          { id: "layout", component: Layout, reads: { user: { code: true } } },
          { id: "page", component: Page, reads: { post: { code: true } } },
        ],
        { payload: { reads: { layout: { user: "ada" }, page: { post: "hi" } } } },
      ),
    )
    expect(body).toBe("<div><p>hi ada</p></div>")
  })
})

describe("ErrorBoundary reset", () => {
  test("renders the page again in the browser without a request", async () => {
    const requests: unknown[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = ((...args: unknown[]) => (
      requests.push(args),
      Promise.reject(new Error("no requests"))
    )) as typeof fetch
    try {
      let fail = true
      let reset!: () => void
      const Page = () =>
        ErrorBoundary({
          children: () => {
            if (fail) throw new Error("kaboom")
            return "<p>ok</p>"
          },
          fallback: (props) => ((reset = props.reset), "<p>failed</p>"),
        })
      const root = { innerHTML: "", querySelector: () => null }
      const head = { push: () => ({ dispose() {} }), apply() {} }
      const ctx = {
        ...context([{ id: "index", component: Page }]),
        head,
        root,
        setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
        navigator: {},
      } as never
      await hydrate(ctx)
      update(ctx)
      expect(root.innerHTML).toBe("<p>failed</p>")
      fail = false
      reset()
      expect(root.innerHTML).toBe("<p>ok</p>")
      expect(requests).toEqual([])
    } finally {
      globalThis.fetch = realFetch
    }
  })
})

test("DefaultErrorPage is styled and links home with Link", () => {
  const html = DefaultErrorPage({ error: { status: 404, message: "Not found", url: "/missing" } })
  expect(html).toMatch(/<main[^>]*style="[^"]*system-ui[^"]*text-align:\s?center[^"]*"/)
  expect(html).toMatch(/<h1[^>]*style="[^"]*font-size:\s?4rem[^"]*"[^>]*>404<\/h1>/)
  expect(html).toMatch(
    /<a[^>]*href="\/"[^>]*data-hamur-prefetch="hover visible tap"[^>]*>Back home<\/a>|<a[^>]*data-hamur-prefetch="hover visible tap"[^>]*href="\/"[^>]*>Back home<\/a>/,
  )
})

test("showError is exported", () => {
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
    type Post = { id: number; secret: string }
    const Page = () => {
      const result = useFetch<Post, Post, "id">("/api/x", { key: "k", pick: ["id"] })
      clear = result.clear
      const id: number | undefined = result.data?.id
      // @ts-expect-error secret is not picked
      void result.data?.secret
      return `<p>${id}</p>`
    }
    expect(
      (await render(context([{ id: "page", component: Page }], { app: { asyncData, fetch } as unknown as AppContext })))
        .body,
    ).toBe("<p>1</p>")
    expect(asyncData.dump()).toEqual({ k: { data: { id: 1 } } })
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
    await expect(render(context([{ id: "p", component: () => Navigate({ to: "/b" }) }]))).rejects.toMatchObject({
      to: "/b",
      status: 302,
    })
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

const requestApp = () => {
  const request = new Request("http://example.test/p?x=1", { headers: { "accept-language": "tr", cookie: "c=1" } })
  return { event: { request, url: new URL(request.url) }, fetch: () => {} } as never as AppContext
}

describe("request helpers", () => {
  test("useRequestURL, useRequestHeader, useRequestHeaders, useRequestEvent and useRequestFetch read the request on the server", async () => {
    const app = requestApp()
    const Page = () =>
      `<p>${useRequestURL().host}|${useRequestHeader("accept-language")}|${Object.keys(useRequestHeaders(["cookie", "x-none"])).join(",")}|${useRequestEvent() === app.event}|${useRequestFetch() === app.fetch}</p>`
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe(
      "<p>example.test|tr|cookie|true|true</p>",
    )
  })
})

const responseApp = () => {
  const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
  return { event, app: { event } as never as AppContext }
}

describe("response helpers", () => {
  test("setResponseStatus, useResponseHeader and the components write event.response on the server", async () => {
    const { event, app } = responseApp()
    const Page = () => {
      setResponseStatus(404, "Gone")
      useResponseHeader("x-a").value = "1"
      useResponseHeader("x-b").value = "2"
      useResponseHeader("x-c").value = "3"
      useResponseHeader("x-c").value = undefined
      return "<p>own markup</p>"
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>own markup</p>")
    expect([
      event.response.status,
      event.response.statusText,
      event.response.headers.get("x-a"),
      event.response.headers.get("x-b"),
      event.response.headers.get("x-c"),
    ]).toEqual([404, "Gone", "1", "2", null])
  })

  test("without an event they do nothing", async () => {
    const app = {} as never as AppContext
    const Page = () => {
      setResponseStatus(404)
      const header = useResponseHeader("x-a")
      header.value = "1"
      return `<p>${header.value}</p>`
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>undefined</p>")
  })
})

describe("async data entry, clearState and callOnce", () => {
  const setup = () => {
    const asyncData = makeAsyncData({ ssr: true })
    const state = makeState()
    return { asyncData, state, app: makeApp({ state, asyncData, config: { public: {} }, head: makeHead() }) }
  }

  test("useAsyncDataEntry shows the entry of another component's key, undefined without one, and writing it keeps status and notifies", async () => {
    const { app, asyncData } = setup()
    asyncData.fetch("todos", async () => [1, 2])
    await asyncData.settled()
    let write: (data: number[]) => void = () => {}
    const B = () => {
      const entry = useAsyncDataEntry<number[]>("todos")
      write = (next) => void (entry.data = next)
      const missing = useAsyncDataEntry("none")
      return `<p>${JSON.stringify(entry.data)}|${String(missing.data)}</p>`
    }
    const body = (await render(context([{ id: "p", component: B }], { app }))).body
    expect((body as string).replace("<p>", "").replace("</p>", "")).toBe("[1,2]|undefined")
    let notified = 0
    asyncData.subscribe("todos", () => void notified++)
    write([3])
    expect(asyncData.get("todos")).toMatchObject({ status: "success", data: [3] })
    expect(notified).toBe(1)
  })

  test("clearState from a component puts a key back to the init its useState gave", async () => {
    const { app, state } = setup()
    const Page = () => {
      const count = useState("count", () => 0)
      count.value = 5
      clearState("count")
      return "<p>x</p>"
    }
    await render(context([{ id: "p", component: Page }], { app }))
    expect(state.get("count")).toBe(0)
  })

  test("callOnce runs a key once however often it is called in a render", async () => {
    const { app } = setup()
    const calls: string[] = []
    const Page = () => {
      void callOnce("k", () => void calls.push("a"))
      void callOnce("k", () => void calls.push("b"))
      return "<p>x</p>"
    }
    await render(context([{ id: "p", component: Page }], { app }))
    await Promise.resolve()
    expect(calls).toEqual(["a"])
  })
})

test("useRouter().resolve() of a named route gives its href", async () => {
  let href: string | undefined
  const Page = () => {
    href = useRouter().resolve({ name: "users-id", params: { id: 1 } } as never).href
    return ""
  }
  await render(context([{ id: "index", component: Page }]))
  expect(href).toBe("/users/1")
})

import { refreshCookie } from "./index.ts"
import { afterAll, beforeAll, setSystemTime } from "bun:test"
import { Time } from "./index.ts"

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
    const Page = () => {
      const config = useRuntimeConfig().public as { theme: { dark: boolean } }
      return `<p>${useCookie("theme", { decode: String }).value} ${config.theme.dark}</p>`
    }
    const draw = async () => (await render(context([{ id: "page", component: Page }], { app }))).body
    expect(await draw()).toBe("<p>light false</p>")
    values.theme = "dark"
    refreshCookie("theme", { app })
    expect(refreshed).toEqual(["theme"])
    expect(await draw()).toBe("<p>dark false</p>")
  })
})

describe("createUseFetch, lazy variants and pending", () => {
  const setup = (config: Record<string, unknown> = {}) => {
    const seen: Array<{ path: string; xk: string | null }> = []
    const fetch = createFetch({
      local: () => async (request) => {
        const url = new URL(request.url)
        seen.push({ path: url.pathname, xk: request.headers.get("x-k") })
        return Response.json({ path: url.pathname })
      },
    })
    const asyncData = makeAsyncData({ ssr: true })
    return {
      seen,
      asyncData,
      app: makeApp({
        state: makeState(),
        asyncData,
        config: { public: {}, ...config },
        head: makeHead(),
        fetch,
      }),
    }
  }
  const p = (content: string) => `<p>${content}</p>`
  const show = async (app: AppContext, Page: () => string) =>
    String((await render(context([{ id: "p", component: Page }], { app }))).body)

  test("useApi('/todos') hits /api/todos with x-k, a call's header and baseURL win, and the key is the core fetchKey", async () => {
    const { app, asyncData, seen } = setup()
    const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
    const Page = () => {
      const todos = useApi<{ path: string }>("/todos")
      const other = useApi<{ path: string }>("/other", { baseURL: "/v2", headers: { "x-k": "2" } })
      return p(`${todos.data?.path}|${other.data?.path}`)
    }
    expect(await show(app, Page)).toBe("<p>/api/todos|/v2/other</p>")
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
    const { app, seen } = setup()
    const own: unknown[] = []
    const client = Object.assign(
      async (url: string, options: Record<string, unknown>) => (own.push([url, options.baseURL]), { path: url }),
      { raw: () => {} },
    ) as never
    const useOwn = createUseFetch((options) => ({ ...options, baseURL: "/fn" }), { $fetch: client })
    const Page = () => p(String(useOwn<{ path: string }>("/x").data?.path))
    expect(await show(app, Page)).toBe("<p>/x</p>")
    expect(own).toEqual([["/x", "/fn"]])
    expect(seen).toEqual([])
  })

  test("createUseAsyncData puts its defaults under the call's options", async () => {
    const { app } = setup()
    const useDoubled = createUseAsyncData({ transform: (n: number) => n * 2 })
    const Page = () => {
      const a = useDoubled<number>("a", async () => 21)
      const b = useDoubled<number>("b", async () => 21, { transform: (n: number) => n + 1 })
      return p(`${a.data}|${b.data}`)
    }
    expect(await show(app, Page)).toBe("<p>42|22</p>")
  })

  test("useLazyFetch and useLazyAsyncData are the call with lazy: true; the server waits as for lazy, and pending is false once settled", async () => {
    const { app, asyncData } = setup()
    const Page = () => {
      const fetched = useLazyFetch<{ path: string }>("/api/a")
      const computed = useLazyAsyncData<number>("lazy-k", async () => 7)
      return p(`${fetched.data?.path}|${fetched.status}|${fetched.pending}|${computed.data}|${computed.pending}`)
    }
    expect(await show(app, Page)).toBe("<p>/api/a|success|false|7|false</p>")
    expect(asyncData.isLazy(fetchKey("/api/a"))).toBe(true)
    expect(asyncData.isLazy("lazy-k")).toBe(true)
  })

  test("pending is true for an idle entry with no data only under app.asyncData.pendingWhenIdle, and false after an error", async () => {
    const Page = () => {
      const idle = useAsyncData<number>("idle-k", async () => 1, { immediate: false })
      const failed = useAsyncData<number>("failed-k", async () => {
        throw new Error("no")
      })
      return p(`${idle.status}:${idle.pending}|${failed.status}:${failed.pending}`)
    }
    expect(await show(setup().app, Page)).toBe("<p>idle:false|error:false</p>")
    expect(await show(setup({ pendingWhenIdle: true }).app, Page)).toBe("<p>idle:true|error:false</p>")
  })
})

describe("useMatches", () => {
  const matched = [
    { name: "parent", path: "/p", meta: {} },
    { name: "child", path: "/p/:id", meta: {} },
  ]
  const reads = { parent: { title: "Parent" }, child: { title: "Child" }, other: { title: "Other" } }
  const show = async (component: () => string, overrides: Partial<RenderContext> = {}) =>
    String((await render(context([{ id: "layout:default", component }], overrides))).body)
  const layout = () => {
    const matches = useMatches()
    const titles = matches.map((entry) => entry.data?.title).join(",")
    const params = matches
      .map((entry) =>
        Object.entries(entry.params)
          .map(([name, value]) => `${name}=${value}`)
          .join("&"),
      )
      .join(";")
    return `<p>${titles}|${params}</p>`
  }

  test("a layout shows the reads of the matched routes and nothing of a route that is not matched", async () => {
    const body = await show(layout, { route: route({ matched, params: { id: "7" } }), payload: { reads } })
    expect(body).toBe("<p>Parent,Child|;id=7</p>")
  })

  test("a matched route without reads has data undefined and keeps its params", async () => {
    const body = await show(layout, {
      route: route({ matched, params: { id: "1" } }),
      payload: { reads: { child: { title: "Child" } } },
    })
    expect(body).toBe("<p>,Child|;id=1</p>")
  })
})

describe("useLayoutSegment, useLayoutSegments and outlet context", () => {
  const matched = [
    { name: "blog", path: "/blog", meta: {} },
    { name: "blog-slug", path: "/blog/:slug", meta: {} },
  ]
  const at = (url: string) => route({ path: url, matched, params: { slug: "hello" } })
  const seen = (label: string) => `<i>${label}=${useLayoutSegment()}:${useLayoutSegments().join("/")}</i>`
  const entries = [
    { id: "layout:default", component: () => `<div>${seen("layout")}${Outlet()}</div>` },
    { id: "blog", component: () => `<div>${seen("blog")}${Outlet()}</div>` },
    { id: "blog-slug", component: () => `<div>${seen("post")}</div>` },
  ]
  const show = async (components: RenderContext["tree"]["components"], url = "/blog/hello") =>
    String((await render(context(components, { route: at(url) }))).body)

  test("each level sees the segments below it", async () => {
    const body = await show(entries)
    expect(body).toContain("<i>layout=blog:blog/hello</i>")
    expect(body).toContain("<i>blog=hello:hello</i>")
    expect(body).toContain("<i>post=null:</i>")
  })

  test("the segments follow the url", async () => {
    expect(await show(entries, "/blog/other")).toContain("<i>layout=blog:blog/other</i>")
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
    const of = (slot: string) => `<i>${slot}=${useLayoutSegment(slot)}:${useLayoutSegments(slot).join("/")}</i>`
    const Slotted = () => `<div>${of("team")}${of("modal")}${of("fallback")}${of("nope")}</div>`
    const body = await show([{ id: "blog", component: Slotted, outlets: slots }], "/blog/other")
    expect(body).toContain("<i>team=hello:hello</i>")
    expect(body).toContain("<i>modal=photo:photo/7</i>")
    expect(body).toContain("<i>fallback=null:</i>")
    expect(body).toContain("<i>nope=null:</i>")
  })

  test("the context of the nearest Outlet reaches the entries below it", async () => {
    const Top = () => `<div>${Outlet({ context: { user: "ada" } })}</div>`
    const Mid = () => `<div><b>${useOutletContext<{ user: string }>().user}</b>${Outlet({ context: "inner" })}</div>`
    const Bottom = () => `<u>${useOutletContext<string>()}</u><s>${String(useOutletContext())}</s>`
    const body = await show([
      { id: "layout:default", component: Top },
      { id: "blog", component: Mid },
      { id: "blog-slug", component: Bottom },
    ])
    expect(body).toBe("<div><div><b>ada</b><u>inner</u><s>inner</s></div></div>")
  })

  test("an Outlet without a context leaves the one above and nothing leaks out of it", async () => {
    const Top = () => `<div>${Outlet({ context: "top" })}${String(useOutletContext())}</div>`
    const Mid = () => Outlet()
    const Bottom = () => `<u>${useOutletContext<string>()}</u>`
    expect(
      await show([
        { id: "layout:default", component: Top },
        { id: "blog", component: Mid },
        { id: "blog-slug", component: Bottom },
      ]),
    ).toBe("<div><u>top</u>undefined</div>")
  })
})

describe("useMarkdownPage", () => {
  const markdownPage = {
    frontmatter: { title: "Intro" },
    headings: [{ depth: 2, id: "first", text: "First" }],
    toc: [{ id: "first", text: "First", depth: 2, children: [] }],
  }
  const show = async (page?: typeof markdownPage) =>
    String(
      (
        await render(
          context([
            {
              id: "layout:default",
              component: () =>
                `<div>${
                  useMarkdownPage()
                    ?.toc.map((link) => link.text)
                    .join("|") ?? "none"
                }${Outlet()}</div>`,
            },
            {
              id: "intro",
              component: () => `<p>${String(useMarkdownPage()?.frontmatter.title ?? "none")}</p>`,
              ...(page ? { markdownPage: page } : {}),
            },
          ]),
        )
      ).body,
    )

  test("a layout and the page read the markdownPage of the page entry", async () => {
    expect(await show(markdownPage)).toBe("<div>First<p>Intro</p></div>")
  })

  test("it is undefined when the page is not a Markdown or MDX page", async () => {
    expect(await show()).toBe("<div>none<p>none</p></div>")
  })
})

describe("useRoute status, error and renderMode", () => {
  const show = async (payload: Record<string, unknown>, error?: ReturnType<typeof createError>) => {
    const Page = () => {
      const current = useRoute()
      return `<p>${current.status}|${current.renderMode}|${current.error?.status ?? "none"}</p>`
    }
    return String(
      (
        await render(
          context([{ id: "p", component: Page }], {
            payload,
            ...(error ? { tree: { components: [{ id: "p", component: Page }], error } } : {}),
          }),
        )
      ).body,
    )
  }

  test("a read's status, the page's render mode and no error on an ordinary page", async () => {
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
  const attributes = (fields: object) =>
    Object.entries(fields)
      .filter(([, value]) => value !== undefined && value !== false)
      .map(([name, value]) => `${name}="${value}"`)
      .join(" ")
  const Page = (run?: boolean) => () => {
    const form = useForm(hang)
    const action = useAction(hang, { instance: 7 })
    if (run) void action.run({ email: "a" })
    return `<form><input ${attributes(form.fields.email.as("email"))}><i>${form.pending} ${form.for(7).pending} ${form.fields.email.issues().length}</i></form>`
  }
  const page = async (overrides: object, run?: boolean) =>
    String((await render(context([{ id: "p", component: Page(run) }], overrides as Partial<RenderContext>))).body)

  test("a no-JS refusal of the handler fills its field, and fields are typed from the handler", async () => {
    const markup = await page({ payload: { handlerState: refused }, app: {} })
    expect(inputOf(markup)).toEqual({ name: "email", type: "email", value: "kept", "aria-invalid": "true" })
    expect(markup).toContain("<i>false false 1</i>")
  })

  test("a running useAction(fn, { instance: 7 }) is pending on for(7) only", async () => {
    const app = {}
    const markup = await page({ app }, true)
    expect(markup).toContain("<i>false true 0</i>")
    expect(pendingRuns(app)).toMatchObject([{ fn: hang, instance: 7, input: { email: "a" } }])
  })
})

describe("useServerSeoMeta and useHeadSafe", () => {
  test("the server render writes a useServerSeoMeta tag marked s; useHeadSafe drops what is not allowed", async () => {
    const head = makeHead()
    const Page = () => {
      useServerSeoMeta({ ogTitle: "OG" })
      useHeadSafe({
        htmlAttrs: { lang: "tr", style: "x" } as { lang: string },
        meta: [{ "http-equiv": "refresh", content: "0" } as { content: string }],
      })
      return "<p>page</p>"
    }
    const { body } = await render(context([{ id: "p", component: Page }], { head }))
    expect(body).toBe("<p>page</p>")
    const rendered = head.render()
    expect(rendered.head).toEqual(['<meta property="og:title" content="OG" data-hamur-head="s">'])
    expect(rendered.htmlAttrs).toBe('lang="tr" data-hamur-head-attrs="lang"')
  })
})

describe("route boundaries", () => {
  const Layout = ({ children }: HtmlProps) => `<div><nav>nav</nav>${children}</div>`
  const Broken = (): string => {
    throw createError({ status: 500, message: "page broke" })
  }
  const Boundary = ({ error, clearError }: HtmlProps) => {
    const { status, message } = error as unknown as { status: number; message: string }
    return `<section>Boundary ${status} ${message} ${useError()?.message} ${typeof clearError}</section>`
  }
  const tree = (page: unknown) =>
    [
      { id: "dash", component: Layout, boundary: { error: Boundary } },
      { id: "dash-broken", component: page, boundary: { error: Boundary } },
    ] as RenderContext["tree"]["components"]

  test("a page that throws renders the boundary inside the layout, with the error's status and payload.boundary", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const payload: Record<string, unknown> = {}
    const { body } = await render(
      context(tree(Broken), { app: { event } as never as AppContext, payload, route: route({ name: "dash-broken" }) }),
    )
    expect(body).toBe("<div><nav>nav</nav><section>Boundary 500 page broke page broke function</section></div>")
    expect(event.response.status).toBe(500)
    expect(payload.status).toBe(500)
    expect((payload.boundary as { id: string }).id).toBe("dash-broken:error")
  })

  test("a throw with fatal: true is not caught", async () => {
    const Fatal = (): string => {
      throw createError({ status: 500, fatal: true })
    }
    await expect(render(context(tree(Fatal)))).rejects.toThrow()
  })

  test("a Navigate under a route boundary throws its redirect unmasked, and no boundary reports it", async () => {
    const masked: unknown[] = []
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const app = {
      event,
      maskError: (error: unknown) => (masked.push(error), createError({ status: 500 })),
    } as unknown as AppContext
    const entries = tree(() => Navigate({ to: "/b" }))
    await expect(render(context(entries, { app }))).rejects.toMatchObject({ to: "/b", status: 302 })
    expect(masked).toEqual([])
    expect(event.response.status).toBe(200)
  })

  test("a cookie the page set before it rendered Navigate stays on the response", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const Page = () => {
      event.response.headers.append("set-cookie", "c565=1; Path=/")
      return Navigate({ to: "/b" })
    }
    await expect(
      render(context([{ id: "p", component: Page }], { app: { event } as unknown as AppContext })),
    ).rejects.toMatchObject({ to: "/b" })
    expect(event.response.headers.getSetCookie()).toContain("c565=1; Path=/")
  })

  test("a page without a covering boundary throws as before", async () => {
    await expect(render(context([{ id: "p", component: Broken }]))).rejects.toThrow("page broke")
  })

  test("a boundary entry of the tree renders with useError() holding its error", async () => {
    const error = { status: 500, message: "from load", statusText: "x", route: "dash-broken" }
    const { body } = await render(
      context([
        { id: "dash", component: Layout },
        { id: "dash-broken:error", caught: "error", component: Boundary, props: { error, clearError: () => {} } },
      ]),
    )
    expect(body).toBe("<div><nav>nav</nav><section>Boundary 500 from load from load function</section></div>")
  })

  test("an error the boundary itself throws reaches no boundary above it", async () => {
    const Throwing = (): string => {
      throw new Error("boundary broke")
    }
    const entries = tree(Broken)
    entries[1] = { ...entries[1]!, boundary: { error: Throwing } }
    await expect(render(context(entries))).rejects.toThrow("boundary broke")
  })

  test("a page that throws a 404 renders the not-found component, not the route boundary, with payload.boundary <route>:not-found", async () => {
    const Missing = (): string => {
      throw createError({ status: 404, message: "no item" })
    }
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const app = { event } as never as AppContext
    const payload: Record<string, unknown> = {}
    const entries = [
      { id: "dash", component: Layout },
      { id: "dash-broken", component: Missing, boundary: { error: Broken, notFound: Boundary } },
    ] as RenderContext["tree"]["components"]
    const result = await render(context(entries, { app, payload, route: route({ name: "dash-broken" }) }))
    expect(result.body).toBe("<div><nav>nav</nav><section>Boundary 404 no item no item function</section></div>")
    expect(event.response.status).toBe(404)
    expect((payload.boundary as { id: string }).id).toBe("dash-broken:not-found")
  })

  test("another status under a not-found component alone is not caught", async () => {
    await expect(
      render(context([{ id: "dash-broken", component: Broken, boundary: { notFound: Boundary } }])),
    ).rejects.toThrow("page broke")
  })

  test("a not-found entry in a parent's Outlet and the root one render with useError() holding their error", async () => {
    const error = { status: 404, message: "Not Found", statusText: "Not Found" }
    const outlet = await render(
      context([
        { id: "dash", component: Layout },
        { id: "dash:not-found", caught: "not-found", component: Boundary, props: { error, clearError: () => {} } },
      ]),
    )
    expect(outlet.body).toBe("<div><nav>nav</nav><section>Boundary 404 Not Found Not Found function</section></div>")
    const root = await render(
      context([{ id: ":not-found", caught: "not-found", component: Boundary, props: { error, clearError: () => {} } }]),
    )
    expect(root.body).toContain("<section>Boundary 404 Not Found Not Found function</section>")
  })

  test("the layout above a not-found entry reads the error with useError()", async () => {
    const error = { status: 404, message: "Not Found", statusText: "Not Found" }
    const Chrome = ({ children }: HtmlProps) => `<div>${useError() ? "" : "<nav>nav</nav>"}${children}</div>`
    const caught = {
      id: ":not-found",
      caught: "not-found" as const,
      component: Boundary,
      props: { error, clearError: () => {} },
    }
    const missing = await render(context([{ id: "layout:default", component: Chrome }, caught]))
    expect(missing.body).toBe("<div><section>Boundary 404 Not Found Not Found function</section></div>")
    const found = await render(
      context([
        { id: "layout:default", component: Chrome },
        { id: "p", component: () => "<p>ok</p>" },
      ]),
    )
    expect(found.body).toBe("<div><nav>nav</nav><p>ok</p></div>")
  })

  test("a page rendered while the app's error store still holds the last error reads none", async () => {
    const app = { error: { get: () => ({ status: 500, message: "last", url: "/" }) } } as unknown as AppContext
    const Page = () => `<p>${useError()?.message ?? "none"}</p>`
    expect((await render({ ...context([{ id: "p", component: Page }]), app })).body).toBe("<p>none</p>")
  })
})

describe("Link relative and useResolvedPath", () => {
  const markup = async () => {
    const route_ = route({
      path: "/users/5/",
      params: { id: "5" },
      matched: [{ name: "users-id", path: "/users/:id", meta: {} }],
    })
    const Page = () =>
      `<div>${Link({ to: "..", relative: "route", children: "up" })}${Link({ to: "./edit", relative: "route", children: "edit" })}${Link({ to: "./edit", children: "plain" })}<p>${useResolvedPath("./edit", { relative: "route" })}</p></div>`
    return (await render(context([{ id: "p", component: Page }], { route: route_ }))).body as string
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
  const datetime = "2026-11-15T15:45:00Z"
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
      head: makeHead(),
      event: { request, url: new URL(request.url) } as never,
    })
  }
  const clientApp = (server: AppContext) => makeApp({ state: makeState(server.state.dump()), config, head: makeHead() })
  const expected = [
    `<time datetime="${iso}" data-locale="en-US" data-time-zone="Asia/Tokyo">11/16/2026</time>`,
    `<time datetime="${iso}" data-locale="de-DE" data-time-zone="UTC">15.11.2026</time>`,
    `<time datetime="${iso}" data-locale="en" data-time-zone="UTC">2 minutes ago</time>`,
  ].join("")
  const Group = () =>
    `<div>${Time({ datetime, locale: "en-US", timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" })}${Time({ datetime })}${Time({ datetime: new Date(datetime), locale: "en", relative: true })}</div>`
  const Extra = () => Time({ datetime, locale: "en-US", year: "numeric", class: "note" })
  const show = async (Page: () => string, app: AppContext) =>
    (await render(context([{ id: "p", component: Page }], { app }))).body as string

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

describe("page and layout markers", () => {
  const Page = () => "<p>page</p>"
  const Layout = ({ children }: HtmlProps) => `<main>${children}</main>`
  const body = async (components: RenderContext["tree"]["components"]) =>
    String((await renderMarked(context(components))).body)

  test("the deepest page entry sits between page markers and the layout entry between layout markers", async () => {
    expect(
      await body([
        { id: "layout:default", component: Layout },
        { id: "page", component: Page },
      ]),
    ).toBe("<!--hamur-layout--><main><!--hamur-page--><p>page</p><!--/hamur-page--></main><!--/hamur-layout-->")
    expect(await body([{ id: "page", component: Page }])).toBe("<!--hamur-page--><p>page</p><!--/hamur-page-->")
    expect(await body([{ id: "layout:default", component: () => "<i>only</i>" }])).toBe(
      "<!--hamur-layout--><i>only</i><!--/hamur-layout-->",
    )
    expect(await body([])).toBe("")
  })

  test("a parent page is not marked, only the deepest entry, and the app root counts as the layout when there is no layout", async () => {
    const Parent = ({ children }: HtmlProps) => `<section>${children}</section>`
    expect(
      await body([
        { id: "parent", component: Parent },
        { id: "child", component: Page },
      ]),
    ).toBe("<section><!--hamur-page--><p>page</p><!--/hamur-page--></section>")
    expect(
      await body([
        { id: "app:root", component: Layout },
        { id: "page", component: Page },
      ]),
    ).toBe("<!--hamur-layout--><main><!--hamur-page--><p>page</p><!--/hamur-page--></main><!--/hamur-layout-->")
  })

  test("a slot renders no markers of its own", async () => {
    const Parent = () => `<div>${Outlet({ name: "side" })}</div>`
    const side = { components: [{ id: "side-page", component: Page }] }
    expect(await body([{ id: "parent", component: Parent, outlets: { side } }])).toBe(
      "<!--hamur-page--><div><p>page</p></div><!--/hamur-page-->",
    )
  })

  const rootOf = (html: string) => {
    const dom = createFakeDom()
    dom.setHTML(html)
    return dom.root as unknown as Element
  }
  const tags = (elements: Element[]) => elements.map((element) => element.localName)

  test("transitionTargets returns the elements between each pair under ctx.root", async () => {
    const html = await body([
      { id: "layout:default", component: ({ children }: HtmlProps) => `<header></header>${children}<footer></footer>` },
      { id: "page", component: () => "<p>one</p><p>two</p>text<em>three</em>" },
    ])
    const targets = transitionTargets({ root: rootOf(html) } as never)
    expect(tags(targets.page)).toEqual(["p", "p", "em"])
    expect(tags(targets.layout)).toEqual(["header", "p", "p", "em", "footer"])
  })

  test("a pair the HTML does not hold, or does not close, gives no targets", () => {
    expect(transitionTargets({ root: rootOf("<p>no markers</p>") } as never)).toEqual({ page: [], layout: [] })
    expect(transitionTargets({ root: rootOf("<!--hamur-page--><p>open</p>") } as never)).toEqual({
      page: [],
      layout: [],
    })
    expect(transitionTargets({ root: rootOf("<div><!--hamur-page--><!--/hamur-page--></div>") } as never)).toEqual({
      page: [],
      layout: [],
    })
  })

  test("the core runs a page swap, a layout swap, a page turned off and a swap with no element over the markers", async () => {
    const dom = createFakeDom()
    const head = { push: () => ({ dispose() {} }), apply() {} }
    const PageA = () => "<div>A</div>"
    const PageB = () => "<div>B</div>"
    const section = ({ children }: HtmlProps) => `<section>${children}</section>`
    const main = ({ children }: HtmlProps) => `<main>${children}</main>`
    const trees: Record<TreeName, RenderContext["tree"]["components"]> = {
      a: [{ id: "a", component: PageA }],
      b: [{ id: "b", component: PageB }],
      "layout-1": [
        { id: "layout:one", component: section },
        { id: "a", component: PageA },
      ],
      "layout-2": [
        { id: "layout:two", component: main },
        { id: "a", component: PageA },
      ],
      "text-a": [{ id: "text-a", component: () => "a" }],
      "text-b": [{ id: "text-b", component: () => "b" }],
    }
    const ctx = (tree: TreeName) =>
      ({
        ...context(trees[tree]),
        head,
        root: dom.root,
        setRootHTML: (html: string) => dom.setHTML(html),
        navigator: {},
      }) as never
    const scenarios = await runScenarios({
      dom,
      mount: (tree) => mount(ctx(tree)),
      update: (tree) => update(ctx(tree)),
      targets: (tree, level) => transitionTargets(ctx(tree))[level],
    })
    expect(scenarios).toEqual(EXPECTED_SCENARIOS)
  })
})

import { LoadingIndicator, useLoadingIndicator } from "./index.ts"

describe("LoadingIndicator", () => {
  const serverApp = () => {
    const request = new Request("http://example.test/")
    return makeApp({
      state: makeState(),
      config: { public: {} },
      head: makeHead(),
      event: { request, url: new URL(request.url) } as never,
    })
  }
  const show = async (Page: () => string) =>
    (await render(context([{ id: "p", component: Page }], { app: serverApp() }))).body as string

  test("the server renders the bar with no style attribute", async () => {
    const html = await show(() => LoadingIndicator({ color: "red", height: 5 }))
    expect(html).toMatch(/^<div[^>]*data-hamur-loading-indicator[^>]*><\/div>$/)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('data-hamur-color="red"')
    expect(html).not.toContain("style=")
    expect(await show(() => LoadingIndicator())).not.toContain("data-hamur-color")
  })

  test("useLoadingIndicator() gives plain values and the four methods", async () => {
    const Probe = () => {
      const indicator = useLoadingIndicator()
      return `<p>${Object.keys(indicator).sort().join(",")}|${indicator.progress}|${indicator.isLoading}|${indicator.error}|${typeof indicator.start}</p>`
    }
    expect(await show(Probe)).toBe("<p>clear,error,finish,isLoading,progress,set,start|0|false|false|function</p>")
  })
})

describe("LoadingIndicator in the client runtime", () => {
  const head = { push: () => ({ dispose() {} }), apply() {} }
  const setup = (Page: () => string) => {
    const dom = createFakeDom()
    const app = makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
    const listeners = new Set<() => void>()
    let state: NavigationState = { state: "idle", pending: false }
    const navigator = {
      get: () => state,
      subscribe: (listener: () => void) => (listeners.add(listener), () => listeners.delete(listener)),
    }
    const set = (next: NavigationState["state"]) => {
      state = { state: next, pending: false }
      for (const listener of listeners) listener()
    }
    const ctx = {
      ...context([{ id: "index", component: Page }], { app }),
      head,
      root: dom.root,
      setRootHTML: (html: string) => dom.setHTML(html),
      navigator,
    } as never
    return { dom, ctx, set }
  }

  test("a page without the bar mounts and paints on a root that has no querySelectorAll", async () => {
    const root = { innerHTML: "", querySelector: () => null }
    const ctx = {
      ...context([{ id: "index", component: () => "<p>plain</p>" }]),
      head,
      root,
      setRootHTML: (html: string) => void (root.innerHTML = html),
      navigator: {},
    } as never
    await mount(ctx)
    update(ctx)
    expect(root.innerHTML).toContain("<p>plain</p>")
  })

  test("the element's width and opacity follow the store and its look comes from the data attributes", async () => {
    jest.useFakeTimers()
    try {
      const { dom, ctx, set } = setup(() => LoadingIndicator({ color: "red", height: 5, throttle: 0 }))
      await mount(ctx)
      const bar = dom.root.descendants().find((node) => node.attrs.has("data-hamur-loading-indicator"))!
      expect(bar.style).toMatchObject({
        width: "0%",
        opacity: "0",
        background: "red",
        height: "5px",
        position: "fixed",
      })
      set("loading")
      expect(bar.style.opacity).toBe("1")
      jest.advanceTimersByTime(500)
      expect(parseFloat(bar.style.width)).toBeGreaterThan(0)
      set("idle")
      expect(bar.style.width).toBe("100%")
      jest.advanceTimersByTime(900)
      expect(bar.style).toMatchObject({ width: "0%", opacity: "0" })
      update(ctx)
      const painted = dom.root.descendants().find((node) => node.attrs.has("data-hamur-loading-indicator"))!
      expect(painted).not.toBe(bar)
      expect(painted.style.width).toBe("0%")
    } finally {
      jest.useRealTimers()
    }
  })
})

import { Announcer, RouteAnnouncer, useAnnouncer, useRouteAnnouncer } from "./index.ts"

describe("RouteAnnouncer and Announcer", () => {
  const appWith = (routeAnnouncer?: { politeness: "polite" | "assertive" | "off" } | false, server = false) => {
    const request = new Request("http://example.test/")
    return makeApp({
      state: makeState(),
      config: { public: {}, ...(routeAnnouncer === undefined ? {} : { routeAnnouncer }) },
      head: makeHead(),
      ...(server ? { event: { request, url: new URL(request.url) } as never } : {}),
    })
  }
  const show = async (app: AppContext, Page: () => string) =>
    (await render(context([{ id: "p", component: Page }], { app }))).body as string

  test("the server renders the route announcer as the one region, with no style attribute", async () => {
    const html = await show(appWith(undefined, true), () => RouteAnnouncer())
    expect(html.match(/<div/g)).toHaveLength(1)
    for (const part of ['id="__hamur_announcer"', 'aria-live="polite"', 'aria-atomic="true"', 'role="status"'])
      expect(html).toContain(part)
    expect(html).not.toContain("style")
    expect(html).toMatch(/><\/div>$/)
  })

  test("politeness assertive in the config gives aria-live assertive and role alert, and the prop pins it", async () => {
    const html = await show(appWith({ politeness: "assertive" }, true), () => RouteAnnouncer())
    expect(html).toContain('aria-live="assertive"')
    expect(html).toContain('role="alert"')
    const off = await show(appWith(undefined, true), () => RouteAnnouncer({ politeness: "off" }))
    expect(off).toContain('aria-live="off"')
    expect(off).not.toContain("role=")
  })

  test("useRouteAnnouncer().polite() is the next announcement", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useRouteAnnouncer>
    const Page = () => {
      announcer = useRouteAnnouncer()
      return RouteAnnouncer()
    }
    expect(await show(app, Page)).toMatch(/><\/div>$/)
    expect(Object.keys(announcer).sort()).toEqual(["assertive", "message", "polite", "politeness", "set"])
    announcer.polite("Results")
    await Bun.sleep(70)
    expect(announcer.message).toBe("Results")
  })

  test("useAnnouncer().assertive() fills the assertive region and leaves the polite one empty", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useAnnouncer>
    const Page = () => {
      announcer = useAnnouncer()
      return Announcer()
    }
    const html = await show(app, Page)
    expect(html).toMatch(
      /<div id="__hamur_announcer_polite"[^>]*aria-live="polite"[^>]*role="status"><\/div><div id="__hamur_announcer_assertive"[^>]*aria-live="assertive"[^>]*role="alert"><\/div>$/,
    )
    announcer.assertive("Saved")
    await Bun.sleep(70)
    expect(announcer.message).toBe("Saved")
    expect(announcer.politeness).toBe("assertive")
  })

  test("the server gives inert stores", async () => {
    const app = appWith(undefined, true)
    let announcer!: ReturnType<typeof useAnnouncer>
    await show(app, () => {
      announcer = useAnnouncer()
      return Announcer()
    })
    announcer.assertive("Saved")
    await Bun.sleep(70)
    expect(announcer.message).toBe("")
  })
})

describe("RouteAnnouncer and Announcer in the client runtime", () => {
  const head = { push: () => ({ dispose() {} }), apply() {} }
  const setup = (Page: () => string, routeAnnouncer?: { politeness: "polite" | "assertive" | "off" }) => {
    const dom = createFakeDom()
    const app = makeApp({
      state: makeState(),
      config: { public: {}, ...(routeAnnouncer ? { routeAnnouncer } : {}) },
      head: makeHead(),
    })
    const ctx = {
      ...context([{ id: "index", component: Page }], { app }),
      head,
      root: dom.root,
      setRootHTML: (html: string) => dom.setHTML(html),
      navigator: {},
    } as never
    return { dom, ctx, app }
  }
  const find = (dom: ReturnType<typeof createFakeDom>, id: string) =>
    dom.root.descendants().find((node) => node.attrs.get("id") === id)!

  test("a client paint never releases a server render's claim", async () => {
    const { app, ctx } = setup(() => RouteAnnouncer())
    const store = createRouteAnnouncer(app)
    await render(context([{ id: "index", component: () => RouteAnnouncer() }], { app }))
    await mount(setup(() => "").ctx)
    expect(store.claim(ctx)).toBe(false)
  })

  test("the region is hidden through element.style and holds the text 50 ms after a call, and a repaint writes it again", async () => {
    jest.useFakeTimers()
    try {
      const { dom, ctx, app } = setup(() => RouteAnnouncer())
      await mount(ctx)
      const region = find(dom, "__hamur_announcer")
      expect(region.style.cssText).toContain("clip:rect(0,0,0,0)")
      expect(region.attrs.get("aria-live")).toBe("polite")
      createRouteAnnouncer(app).polite("Results")
      jest.advanceTimersByTime(50)
      expect(region.textContent).toBe("Results")
      update(ctx)
      const painted = find(dom, "__hamur_announcer")
      expect(painted).not.toBe(region)
      expect(painted.textContent).toBe("Results")
    } finally {
      jest.useRealTimers()
    }
  })

  test("a styled region is not hidden, and a pinned politeness stays", async () => {
    const { dom, ctx, app } = setup(() => RouteAnnouncer({ politeness: "off", class: "sr" }))
    await mount(ctx)
    const region = find(dom, "__hamur_announcer")
    expect(region.style.cssText).toBeUndefined()
    createRouteAnnouncer(app).assertive("x")
    expect(region.attrs.get("aria-live")).toBe("off")
  })

  test("Announcer regions hold the text of the page announcer and are hidden through element.style", async () => {
    jest.useFakeTimers()
    try {
      const { dom, ctx, app } = setup(() => Announcer())
      await mount(ctx)
      createAnnouncer(app).assertive("Saved")
      jest.advanceTimersByTime(50)
      expect(find(dom, "__hamur_announcer_assertive").textContent).toBe("Saved")
      expect(find(dom, "__hamur_announcer_polite").textContent).toBe("")
      expect(find(dom, "__hamur_announcer_assertive").style.cssText).toContain("clip:rect(0,0,0,0)")
    } finally {
      jest.useRealTimers()
    }
  })
})

import { transitionName } from "./index.ts"

const HERO_STYLE = /style="[^"]*view-transition-name:\s*hero;?[^"]*"/

describe("transitionName", () => {
  test("the server HTML of an element using it carries view-transition-name", async () => {
    const body = (
      await render(context([{ id: "p", component: () => `<div style="${transitionName("hero")}">x</div>` }]))
    ).body as string
    expect(body).toMatch(HERO_STYLE)
  })

  test("a name that is not a CSS identifier throws", () => {
    expect(() => transitionName("1x")).toThrow('transitionName("1x") is not a CSS identifier')
  })
})

describe("ClientOnly and DevOnly", () => {
  const Page = () => `<main>${ClientOnly(() => "<p>children</p>", { fallback: "<p>fallback</p>" })}</main>`

  test("ClientOnly writes the fallback between markers and the children in a template after it", async () => {
    const result = await render(context([{ id: "index", component: Page }]))
    expect(result.body).toBe(
      "<main><!--hamur-client--><p>fallback</p><!--/hamur-client--><template data-hamur-client><p>children</p></template></main>",
    )
  })

  test("ClientOnly without a fallback writes empty markers", async () => {
    const result = await render(context([{ id: "index", component: () => ClientOnly(() => "<i>x</i>") }]))
    expect(result.body).toBe("<!--hamur-client--><!--/hamur-client--><template data-hamur-client><i>x</i></template>")
  })

  test("a script-free page keeps the fallback and never runs the children", async () => {
    const children = jest.fn(() => "<p>children</p>")
    const result = await render(
      context([{ id: "index", component: () => ClientOnly(children, { fallback: "<p>fallback</p>" }) }], {
        route: route({ meta: { scripts: false } }),
      }),
    )
    expect(result.body).toBe("<p>fallback</p>")
    expect(children).not.toHaveBeenCalled()
  })

  test("a nested ClientOnly sits inside the outer template", async () => {
    const Nested = () => ClientOnly(() => `<b>${ClientOnly(() => "in", { fallback: "f2" })}</b>`, { fallback: "f1" })
    const result = await render(context([{ id: "index", component: Nested }]))
    expect(result.body).toBe(
      "<!--hamur-client-->f1<!--/hamur-client--><template data-hamur-client><b><!--hamur-client-->f2<!--/hamur-client--><template data-hamur-client>in</template></b></template>",
    )
  })

  test("DevOnly renders the fallback outside dev, and with its children removed by the build", () => {
    expect(DevOnly(() => "dev", { fallback: "prod" })).toBe("prod")
    expect(DevOnly(undefined, { fallback: "prod" })).toBe("prod")
    expect(DevOnly(undefined)).toBe("")
  })
})

describe("renderComponent", () => {
  test("renders a function returning a string, or an object's render, with its props", async () => {
    const Counter = ({ start }: Record<string, unknown>) => `<button type="button">count ${String(start)}</button>`
    expect((await renderComponent(Counter, { start: 2 })).html).toContain("count 2")
    expect((await renderComponent({ render: Counter }, { start: 3 })).html).toContain("count 3")
  })

  test("a component that returns no string fails", async () => {
    await expect(renderComponent(() => 1, {})).rejects.toThrow(
      "HAMUR_E4502 renderComponent of the html adapter: the component must return a string",
    )
    await expect(renderComponent({}, {})).rejects.toThrow(
      "HAMUR_E4503 renderComponent of the html adapter takes a function returning a string, or an object with a render function",
    )
  })

  test("the server entry meets the island contract", () => {
    const entry: Required<Pick<AdapterServerEntry, "renderComponent">> = {} as typeof import("./runtime/server.ts")
    expect(entry).toBeDefined()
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

describe("MarkdownTree", () => {
  test("renders the Markdown AST on the server, an internal link through Link", async () => {
    expectMarkdownHtml(MarkdownTree({ value: MARKDOWN_AST }))
    const Page = () => MarkdownTree({ value: ["html", {}, "<b>raw</b>"], raw: (raw) => raw.toUpperCase() })
    expect(String((await render(context([{ id: "p", component: Page }]))).body)).toBe(
      '<hamur-html style="display:contents"><B>RAW</B></hamur-html>',
    )
    expect(MarkdownTree({ value: ["html", {}, "<b>raw</b>"] })).toBe("")
    expectPropertyHtml(MarkdownTree({ value: PROPERTY_AST }))
  })

  test("a component node calls its function with props as written, children and a string argument per named slot", () => {
    const alert = ({ type, title = "", children = "" }: Record<string, any>) =>
      `<div data-type="${type}"><div class="title">${title}</div><div class="body">${children}</div></div>`
    const badge = ({ color, children = "" }: Record<string, any>) => `<span data-color="${color}">${children}</span>`
    expectComponentHtml(MarkdownTree({ value: COMPONENT_AST, components: { alert, badge } }))
  })
})

describe("rerunOnHydrate", () => {
  const html = (calls: { count: number }) => () => {
    calls.count++
    return "<p>page</p>"
  }
  const client = (app: AppContext, component: () => string) => {
    const root = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }
    const head = { push: () => ({ dispose() {} }), apply() {} }
    return {
      ...context([{ id: "index", component }], { app }),
      head,
      root,
      setRootHTML: () => {},
      navigator: {},
    } as never
  }

  test("a server render that calls it sets the state key hydrate reads", async () => {
    const app = makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
    await render(context([{ id: "p", component: () => (rerunOnHydrate(), "<p>x</p>") }], { app }))
    expect(app.state.get(RERUN_STATE_KEY)).toBe(true)
  })

  test("hydrate runs the page again when the key is set, and does not when it is not", async () => {
    const set = makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
    set.state.set(RERUN_STATE_KEY, true)
    const ran = { count: 0 }
    await hydrate(client(set, html(ran)))
    expect(ran.count).toBe(1)

    const unset = makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
    const idle = { count: 0 }
    await hydrate(client(unset, html(idle)))
    expect(idle.count).toBe(0)
  })
})

describe("useHead and hydrate", () => {
  const STYLES = {
    style: [
      { innerHTML: "a{}", key: "docs" },
      { innerHTML: "b{}", key: "showcase" },
    ],
  }
  const newApp = () => makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
  const tree = (layout: () => void, page: () => void) => [
    { id: "layout:default", component: ({ children }: HtmlProps) => (layout(), `<div>${children}</div>`) },
    { id: "index", component: () => (page(), "<p>page</p>") },
  ]

  test("a server render whose layout calls useHead asks hydrate to run the page again; useServerHead alone does not", async () => {
    const client = newApp()
    await render(
      context(
        tree(
          () => useHead(STYLES),
          () => {},
        ),
        { app: client, head: client.head },
      ),
    )
    expect(client.state.get(RERUN_STATE_KEY)).toBe(true)

    const server = newApp()
    await render(
      context(
        tree(
          () => useServerHead(STYLES),
          () => {},
        ),
        { app: server, head: server.head },
      ),
    )
    expect(server.state.get(RERUN_STATE_KEY)).toBeUndefined()
  })

  test("hydrate pushes the layout's style entries and the page's head into the client head", async () => {
    const app = newApp()
    app.state.set(RERUN_STATE_KEY, true)
    const head = makeHead()
    const root = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] }
    const layout = () => useHead(STYLES)
    const page = () => useHead({ title: "Page", meta: [{ name: "description", content: "d" }] })
    await hydrate({
      ...context(tree(layout, page), { app }),
      head,
      root,
      setRootHTML: () => {},
      navigator: {},
    } as never)
    expect(head.render().head).toEqual([
      "<title>Page</title>",
      "<style data-hamur-head>a{}</style>",
      "<style data-hamur-head>b{}</style>",
      '<meta name="description" content="d" data-hamur-head>',
    ])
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

test("an html island has no useRouter(), on an island page or a fully hydrated page", async () => {
  const { hydrateIsland } = await import("./runtime/island.ts")
  const { defineIsland } = await import("./define-island.ts")
  const { setCurrent } = await import("./context.ts")
  setCurrent(undefined)
  const Island = defineIsland({ render: () => "", hydrate: () => void useRouter() })
  const ctx = {
    app: makeApp({ state: makeState(), config: { public: {} }, head: makeHead() }),
    route: route(),
    baseURL: "/",
    idPrefix: "i0",
    slots: {},
  }
  for (const context of [ctx, { ...ctx, navigator: { navigate: async () => {} } }])
    expect(() => hydrateIsland({} as Element, Island, {}, context)).toThrow(
      "HAMUR_E4501 useRouter() must be used inside a Hamur app",
    )
})

test("island() of an island reference writes the server's attributes but uid, ssr and slot-uid in the browser, and connects the islands once", async () => {
  const connects = recordConnects()
  const app = makeApp({ state: makeState(), config: { public: {} }, head: makeHead() })
  const g = globalThis as Record<string, unknown>
  g.document = {}
  let written: string[]
  try {
    written = inIslandRoot({ app, idPrefix: "i0" }, () => [
      island(counter, { start: 1 }, { on: "visible", persist: "p" }),
      island(badge),
    ])
  } finally {
    delete g.document
  }
  await Bun.sleep(0)
  delete g[appGlobal("_import")]
  const props = (value: Record<string, unknown>) => stringify(value, "props").replaceAll('"', "&quot;")
  expect(written).toEqual([
    `<hamur-island component="#hamur-chunk/islands/vue/Counter" library="vue" on="visible" props="${props({ start: 1 })}" persist="p"></hamur-island>`,
    `<hamur-island component="#hamur-chunk/islands/solid/Badge" library="solid" on="load" props="${props({})}"></hamur-island>`,
  ])
  expect(connects).toEqual([app])
})
