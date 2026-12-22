import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import * as adapterIndex from "./index.ts"
import { join } from "node:path"
import { Fragment, h } from "preact"
import type { ComponentChildren } from "preact"
import { Suspense } from "preact/compat"
import { renderToString } from "preact-render-to-string"
import type { AdapterIslandEntry, AdapterServerEntry, RenderContext, ResolvedRoute } from "hamur/adapter"
import { createError, isHamurError, withBase } from "hamur/app"
import { nameNavigateTo } from "../../hamur/src/app/island-navigate.ts"
import { stringify } from "../../hamur/src/shared/serialize.ts"
import { setIslandNavigateError } from "../../hamur/src/app/redirect.ts"
import { createFetch } from "hamur/server"
import { asyncDataKey, createAsyncData, createState, locationHref, setNavigateTarget } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import adapter from "./adapter.ts"
import { pendingRuns } from "hamur/adapter"
import { useOptimistic, useResolvedPath } from "./index.ts"
import type { Handler } from "hamur/adapter"
import {
  navigateTo,
  Await,
  ClientOnly,
  Navigate,
  defineLink,
  ErrorBoundary,
  Form,
  Link,
  type LinkProps,
  type LinkSlot,
  type NavigationState,
  type RouterApi,
  type UseActionResult,
  showError,
  useAction,
  useAsyncData,
  useCookie,
  param,
  read,
  useData,
  useError,
  useFetch,
  useForm,
  useFormStatus,
  useLink,
  useLinkStatus,
  useNavigation,
  useRoute,
  useRouter,
  useRuntimeConfig,
} from "./index.ts"
import { HttpHeader, HttpStatusCode, setResponseStatus, useResponseHeader } from "./index.ts"
import { callOnce, clearState, useAsyncDataEntry, useState } from "./index.ts"
import { useDeferred, useHeadSafe, useServerSeoMeta } from "./index.ts"
import { BodyAttrs, HeadLink, HeadMeta, HeadScript, HeadStyle, HeadTitle, HtmlAttrs } from "./index.ts"
import {
  createUseAsyncData,
  createUseFetch,
  useLazyAsyncData,
  useLazyFetch,
  useMatches,
  useRouteData,
} from "./index.ts"
import { Outlet, useId, useLayoutSegment, useLayoutSegments, useMarkdownPage, useOutletContext } from "./index.ts"
import { fetchKey } from "hamur/adapter"
import {
  createAppContext as makeApp,
  createAsyncData as makeAsyncData,
  createHead as makeHead,
  createState as makeState,
} from "hamur/adapter"
import { useRequestEvent, useRequestFetch, useRequestHeader, useRequestHeaders, useRequestURL } from "./index.ts"
import { render, renderComponent } from "./runtime/server.ts"
import { renderOgComponent } from "../../og-image/src/server/component.ts"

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
  test("describes preact", () => {
    expect(adapter.name).toBe("preact")
    expect(adapter.extensions).toEqual([".tsx", ".jsx"])
    expect(adapter.jsx).toEqual({ runtime: "automatic", importSource: "preact" })
    expect(adapter.peers).toEqual(["preact", "preact-render-to-string"])
  })
})

describe("render", () => {
  const Page = () => h("h1", null, "Hello")

  test("returns a string", async () => {
    const result = await render(context([{ id: "index", component: Page }]))
    expect(result.body).toBe("<h1>Hello</h1>")
  })

  test("returns a stream when streaming", async () => {
    const result = await render(context([{ id: "index", component: Page }], { stream: true }))
    expect(result.body).toBeInstanceOf(ReadableStream)
    expect(await new Response(result.body).text()).toBe("<h1>Hello</h1>")
  })

  describe("streaming", () => {
    const slow = (ms: number, onDone?: () => void) => {
      let done = false
      const ready = new Promise<void>((resolve) => setTimeout(() => ((done = true), onDone?.(), resolve()), ms))
      return () => {
        if (!done) throw ready
        return h("p", null, "slow done")
      }
    }
    const pageWith = (Slow: () => unknown) => () =>
      h(
        "main",
        null,
        h("h1", null, "shell"),
        h(Suspense, { fallback: h("i", null, "loading") }, h(Slow as never, null)),
      )

    test("a Suspense child streams its fallback in the shell chunk, then its content", async () => {
      let settled = false
      const result = await render(
        context([{ id: "p", component: pageWith(slow(200, () => (settled = true))) }], { stream: true }),
      )
      expect(settled).toBe(false)
      const reader = (result.body as ReadableStream<Uint8Array>).getReader()
      const decoder = new TextDecoder()
      const shell = decoder.decode((await reader.read()).value)
      expect(shell).toContain("<h1>shell</h1>")
      expect(shell).toContain("<i>loading</i>")
      expect(shell).not.toContain("slow done")
      let rest = ""
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
        rest += decoder.decode(chunk.value)
      expect(settled).toBe(true)
      expect(rest).toContain("<p>slow done</p>")
    })

    test("ctx.nonce goes on the script the stream adds", async () => {
      const result = await render(
        context([{ id: "p", component: pageWith(slow(10)) }], { stream: true, nonce: "abc123" }),
      )
      expect(await new Response(result.body).text()).toContain('<script nonce="abc123">')
    })

    test("a throw in the shell rejects the render", async () => {
      const Bad = (): never => {
        throw new Error("shell failed")
      }
      await expect(render(context([{ id: "p", component: Bad }], { stream: true }))).rejects.toThrow("shell failed")
    })

    test("an ErrorBoundary masks the error in the streamed body as in the string", async () => {
      const app = { state: createState(), maskError: () => createError({ status: 500 }) } as unknown as AppContext
      const Bad = (): never => {
        throw new Error("kaboom")
      }
      const Page = () =>
        h(ErrorBoundary, { fallback: ({ error }) => h("i", null, (error as Error).message) }, h(Bad, null))
      const streamed = await render(context([{ id: "p", component: Page }], { app, stream: true }))
      expect(await new Response(streamed.body).text()).toBe("<i>Internal Server Error</i>")
    })
  })

  test("nests layouts around pages with children and passes props", async () => {
    const Layout = ({ children, title }: { children?: unknown; title?: string }) =>
      h("main", null, h("h2", null, title), children as never)
    const result = await render(
      context([
        { id: "layout", component: Layout, props: { title: "Docs" } },
        { id: "index", component: Page },
      ]),
    )
    expect(result.body).toBe("<main><h2>Docs</h2><h1>Hello</h1></main>")
  })

  test("useRoute reads the route of the render context", async () => {
    const Page = () => {
      const { path, params, name } = useRoute()
      return h("p", null, `${name} ${path} ${String(params.slug)}`)
    }
    const result = await render(
      context([{ id: "blog", component: Page }], {
        route: route({ name: "blog-slug", path: "/blog/hi", params: { slug: "hi" } }),
      }),
    )
    expect(result.body).toBe("<p>blog-slug /blog/hi hi</p>")
  })

  test("useRoute outside a Hamur app throws", () => {
    const Bare = () => h("p", null, useRoute().path)
    expect(() => renderToString(h(Bare, null))).toThrow("HAMUR_E4401 useRoute() must be used inside a Hamur app")
  })
})

describe("Link", () => {
  const viewTransitionOf = (markup: string) =>
    markup.match(/data-hamur-view-transition(?:="([^"]*)")?/)?.[1] ??
    (markup.includes("data-hamur-view-transition") ? "" : null)
  const html = async (element: unknown) => {
    const Page = () => element as never
    return (await render(context([{ id: "p", component: Page }]))).body as string
  }

  test('a javascript: target renders href="#" and a mailto: target is kept', async () => {
    expect(await html(h(Link, { to: "javascript:alert(1)" as string }, "X"))).toBe(
      '<a href="#" data-hamur-prefetch="hover visible tap">X</a>',
    )
    expect(await html(h(Link, { to: "mailto:a@b.c" }, "M"))).toBe(
      '<a href="mailto:a@b.c" data-hamur-prefetch="hover visible tap">M</a>',
    )
  })

  test("renders a plain anchor with prefetch data attribute", async () => {
    expect(await html(h(Link, { to: "/about" }, "About"))).toBe(
      '<a href="/about" data-hamur-prefetch="hover visible tap">About</a>',
    )
  })

  test("viewTransition renders data-hamur-view-transition", async () => {
    expect(viewTransitionOf(await html(h(Link, { to: "/a", viewTransition: true }, "A")))).toBe("")
    expect(viewTransitionOf(await html(h(Link, { to: "/a", viewTransition: { types: ["slide", "fast"] } }, "A")))).toBe(
      "slide fast",
    )
    expect(viewTransitionOf(await html(h(Link, { to: "/a", viewTransition: false }, "A")))).toBe("false")
    expect(viewTransitionOf(await html(h(Link, { to: "/a" }, "A")))).toBeNull()
  })

  test("pendingClass renders data-hamur-pending-class, nothing by default, the class given otherwise", async () => {
    const pendingOf = (markup: string) => {
      const found = markup.match(/data-hamur-pending-class(?:="([^"]*)")?/)
      return found ? (found[1] ?? "") : null
    }
    expect(pendingOf(await html(h(Link, { to: "/a" }, "A")))).toBeNull()
    expect(pendingOf(await html(h(Link, { to: "/a", pendingClass: "busy" }, "A")))).toBe("busy")
    expect(pendingOf(await html(h(Link, { to: "/a", pendingClass: "" }, "A")))).toBe("")
  })

  test("useLinkStatus returns { pending: false } inside a Link's children and outside any Link", async () => {
    const Status = () => h("i", null, `${Object.keys(useLinkStatus()).join()} ${useLinkStatus().pending}`)
    expect(await html(h(Link, { to: "/a" }, h(Status, null)))).toContain("<i>pending false</i>")
    expect(await html(h(Status, null))).toBe("<i>pending false</i>")
  })

  test("replace and prefetch triggers", async () => {
    expect(await html(h(Link, { to: "/a", replace: true, prefetchOn: "visibility" }, "A"))).toContain(
      'data-hamur-prefetch="visible" data-hamur-replace',
    )
    expect(await html(h(Link, { to: "/a", prefetchOn: "interaction" }, "A"))).toContain('data-hamur-prefetch="hover"')
    expect(await html(h(Link, { to: "/a", prefetchOn: { visibility: true, interaction: true } }, "A"))).toContain(
      'data-hamur-prefetch="hover visible"',
    )
    expect(await html(h(Link, { to: "/a", prefetch: false }, "A"))).toContain('data-hamur-prefetch="none"')
    expect(await html(h(Link, { to: "/a", noPrefetch: true as never }, "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
    expect(await html(h(Link, { to: "/a", prefetch: "hover" as never }, "A"))).toContain(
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

  test("forwards other props", async () => {
    expect(await html(h(Link, { to: "/a", class: "nav" }, "A"))).toContain('class="nav"')
  })

  test('external renders rel="external" and data-hamur-prefetch="false", so no ancestor turns its prefetch on', async () => {
    expect(await html(h(Link, { to: "/a", external: true }, "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="false" rel="external">A</a>',
    )
    expect(await html(h(Link, { to: "/a", external: true, rel: "nofollow" }, "A"))).toContain('rel="external nofollow"')
  })

  test('another origin or target="_blank" gets rel="noopener noreferrer" unless rel or noRel is given', async () => {
    const relOf = (markup: string) => markup.match(/ rel="([^"]*)"/)?.[1] ?? null
    expect(relOf(await html(h(Link, { to: "https://x.dev" }, "A")))).toBe("noopener noreferrer")
    expect(relOf(await html(h(Link, { to: "/a", target: "_blank" }, "A")))).toBe("noopener noreferrer")
    expect(relOf(await html(h(Link, { to: "/a", target: "_blank", rel: "nofollow" }, "A")))).toBe("nofollow")
    expect(relOf(await html(h(Link, { to: "https://x.dev", noRel: true }, "A")))).toBeNull()
    expect(relOf(await html(h(Link, { to: "/a" }, "A")))).toBeNull()
    expect(await html(h(Link, { to: "/a", target: "_blank", download: "" }, "A"))).toContain('target="_blank"')
  })

  test("href is not an alias of to: it is ignored and never reaches the anchor", async () => {
    expect(await html(h(Link, { to: "/a", href: "/b" as never }, "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
  })

  test("prefetchedClass and scroll={false} render their attributes and nothing otherwise", async () => {
    expect(await html(h(Link, { to: "/a", prefetchedClass: "ready", scroll: false, keepFocus: true }, "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap" data-hamur-prefetched-class="ready" data-hamur-scroll="false" data-hamur-keepfocus>A</a>',
    )
    expect(await html(h(Link, { to: "/a", scroll: true }, "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
    )
  })

  test("app.trailingSlash: always gives the href the slash form", async () => {
    const Page = () => h(Link, { to: "/about" }, "A")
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

  test("a function child gets the LinkSlot and renders only what it returns; a button navigates", async () => {
    const calls: unknown[][] = []
    let slot!: LinkSlot
    const Page = () =>
      h(Link, {
        to: "/b",
        replace: true,
        scroll: false,
        children: (link: LinkSlot) => ((slot = link), h("button", { onClick: link.navigate }, "Go")),
      })
    const markup = (
      await render(
        context([{ id: "p", component: Page }], {
          baseURL: "/base/",
          navigator: recordingNavigator(calls),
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
    const page = async (Page: () => unknown, overrides: Partial<RenderContext> = {}) =>
      (await render(context([{ id: "p", component: Page as never }], overrides))).body as string

    test('app.link.exactActiveClass: on renders class="on" on the exact-active link, and the other defaults stay', async () => {
      const Page = () => h(Link, { to: "/about" }, "A")
      expect(await page(Page, { ...here, ...withApp({ exactActiveClass: "on" }) })).toContain(
        'class="router-link-active on"',
      )
      expect(await page(Page, here)).toContain('class="router-link-active router-link-exact-active"')
    })

    test("a Link with no app.link renders what it rendered before", async () => {
      expect(await page(() => h(Link, { to: "/a" }, "A"), withApp({}))).toBe(
        '<a href="/a" data-hamur-prefetch="hover visible tap">A</a>',
      )
    })

    test("app.link.prefetchOn render and prefetchDelay reach every Link without the prop; a prop wins", async () => {
      const app = withApp({ prefetchOn: "render", prefetchDelay: 50 })
      expect(await page(() => h(Link, { to: "/a" }, "A"), app)).toBe(
        '<a href="/a" data-hamur-prefetch="render" data-hamur-prefetch-delay="50">A</a>',
      )
      expect(await page(() => h(Link, { to: "/a", prefetchOn: "tap", prefetchDelay: 0 }, "A"), app)).toBe(
        '<a href="/a" data-hamur-prefetch="tap">A</a>',
      )
      expect(
        await page(
          () => h(Link, { to: "/a", prefetchOn: { interaction: true, tap: true }, prefetchDelay: 80 }, "A"),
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
      expect(await page(() => h(Link, { to: "/a" }, "A"), app)).toBe(
        '<a href="/a" data-hamur-prefetch="none" data-hamur-pending-class="busy" data-hamur-prefetched-class="ready">A</a>',
      )
      expect(await page(() => h(Link, { to: "https://x.dev" }, "A"), app)).toContain('rel="noreferrer"')
      expect(
        await page(
          () => h(Link, { to: "/a", pendingClass: "mine", prefetchOn: "visibility", prefetchedClass: "mine" }, "A"),
          app,
        ),
      ).toBe(
        '<a href="/a" data-hamur-prefetch="visible" data-hamur-pending-class="mine" data-hamur-prefetched-class="mine">A</a>',
      )
      expect(
        await page(() => h(Link, { to: "https://x.dev" }, "A"), withApp({ externalRelAttribute: false })),
      ).not.toContain("rel=")
    })

    test("defineLink sets defaults over app.link and a prop still wins", async () => {
      const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })
      const markup = await page(
        () =>
          h(Fragment, null, h(NavLink, { to: "/about" }, "A"), h(NavLink, { to: "/about", activeClass: "own" }, "B")),
        { ...here, ...withApp({ activeClass: "app", exactActiveClass: "on" }) },
      )
      const [first, second] = markup.split("</a>")
      for (const attribute of [
        'class="current on"',
        'aria-current="page"',
        'href="/about"',
        'data-hamur-prefetch="visible"',
        ">A",
      ])
        expect(first).toContain(attribute)
      expect(second).toContain('class="own on"')
    })

    test("a MyButtonLink built on useLink gets aria-current and navigates without a document request", async () => {
      const calls: unknown[][] = []
      let slot!: LinkSlot
      const MyButtonLink = ({ to }: { to: string }) => (
        (slot = useLink(to, { replace: true })),
        h("a", slot.attrs, "Go")
      )
      const markup = await page(() => h(MyButtonLink, { to: "/about" }), {
        ...here,
        navigator: recordingNavigator(calls),
      } as Partial<RenderContext>)
      expect(markup).toBe(
        '<a aria-current="page" href="/about" data-hamur-prefetch="hover visible tap" data-hamur-replace>Go</a>',
      )
      expect(slot).toMatchObject({ href: "/about", active: true, exact: true, pending: false })
      let prevented = false
      await slot.navigate({ preventDefault: () => (prevented = true) } as unknown as Event)
      expect(prevented).toBe(true)
      expect(calls).toEqual([["navigate", "/about", { replace: true }]])
    })

    test("useLink reads app.link for its attributes", async () => {
      let slot!: LinkSlot
      const Reader = () => ((slot = useLink("/b")), null)
      await page(() => h(Reader, {}), withApp({ prefetchOn: "visibility", pendingClass: "busy" }))
      expect(slot.attrs).toEqual({ href: "/b", "data-hamur-prefetch": "visible", "data-hamur-pending-class": "busy" })
    })
  })
})

test("Link with state keeps the app's object and callback refs", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/link-client.ts")], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual({ objectRef: "a", objectState: { from: "list" }, callbackRef: ["a", null] })
})

test("an entry mounts again when its key changes and keeps its state when the key stays", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/key-client.ts")], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual([1, 1, 2, 3, 3])
})

describe("Form", () => {
  const form = async (props: Record<string, unknown>, overrides: Partial<RenderContext> = {}) => {
    const Page = () => h(Form, props, h("input", { name: "title" }))
    return (
      await render(
        context([{ id: "p", component: Page }], {
          route: route({ path: "/todos", fullPath: "/todos?q=1#top" }),
          ...overrides,
        }),
      )
    ).body as string
  }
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
    await expect(form({ method: "post" } as never)).rejects.toThrow(message)
    await expect(form({ action: "/elsewhere", method: "post" } as never)).rejects.toThrow(message)
    // @ts-expect-error a string action takes no method but get
    const typed: FormProps = { action: "/elsewhere", method: "post" }
    expect(typed.method).toBe("post")
  })

  test("renders a plain GET form to the page on screen, without its hash, and marks it for the navigator", async () => {
    const markup = await form({})
    expect(attributes(markup)).toEqual({ method: "get", action: "/todos?q=1", "data-hamur-form": "" })
    expect(markup).toEndWith('<input name="title"/></form>')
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

  test("other props go to the form and a form outside an app keeps the action out", async () => {
    expect(attributes(await form({ class: "todo", id: "f" }))).toMatchObject({ class: "todo", id: "f" })
    expect(attributes(renderToString(h(Form, {})))).toEqual({ method: "get", "data-hamur-form": "" })
  })
})

const at = async (path: string, matched: ResolvedRoute["matched"], query: ResolvedRoute["query"] = {}) => {
  const links = h(
    "div",
    null,
    h(Link, { to: "/about", class: "nav" }, "A"),
    h(Link, { to: "/" }, "B"),
    h(Link, { to: "/nested" }, "C"),
    h(Link, { to: "/about?c=1", activeClass: "on", exactActiveClass: "here", ariaCurrentValue: "step" }, "D"),
    h(Link, { to: "https://example.com/about" }, "E"),
    h(Link, { to: "/about?c=1#f", "aria-current": "location" }, "F"),
    h(Link, { to: "/about?c=2" }, "G"),
  )
  const Page = () => links
  return (await render(context([{ id: "p", component: Page }], { route: route({ path, matched, query }) })))
    .body as string
}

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

describe("ClientOnly", () => {
  test("renders the fallback on the server", async () => {
    const Page = () => h(ClientOnly, { fallback: h("i", null, "wait") }, h("b", null, "now"))
    const result = await render(context([{ id: "p", component: Page }]))
    expect(result.body).toBe("<i>wait</i>")
  })

  test("renders nothing without a fallback", async () => {
    const Page = () => h("div", null, h(ClientOnly, null, h("b", null, "now")))
    const result = await render(context([{ id: "p", component: Page }]))
    expect(result.body).toBe("<div></div>")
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
  const text = async (body: string | ReadableStream<Uint8Array>) =>
    typeof body === "string" ? body : new Response(body).text()

  const awaiting = (resolve: Promise<string>, error?: (error: Error) => ComponentChildren) => () =>
    h(Await<Promise<string>>, {
      resolve,
      fallback: h("i", null, "loading"),
      ...(error ? { error } : {}),
      children: (value: string) => h("b", null, value),
    })

  test("is exported", () => {
    expect(typeof Await).toBe("function")
    expect(typeof useDeferred).toBe("function")
  })

  test("a pending value streams the fallback in the first chunk", async () => {
    const result = await render(context([{ id: "p", component: awaiting(pending()) }], { stream: true }))
    const reader = (result.body as ReadableStream<Uint8Array>).getReader()
    const first = new TextDecoder().decode((await reader.read()).value)
    void reader.cancel()
    expect(first).toContain("<i>loading</i>")
    expect(first).not.toContain("<b>")
  })

  test("a settled value renders in place", async () => {
    const result = await render(context([{ id: "p", component: awaiting(fulfilled("ready")) }]))
    expect(await text(result.body)).toContain("<b>ready</b>")
  })

  test("a rejection renders the error slot", async () => {
    const result = await render(
      context([
        {
          id: "p",
          component: awaiting(rejected(new Error("Internal Server Error")), (error) => h("u", null, error.message)),
        },
      ]),
    )
    expect(await text(result.body)).toContain("<u>Internal Server Error</u>")
  })

  test("a plain value renders as a fulfilled one", async () => {
    const Page = () => h(Await<number>, { resolve: 5, children: (value: number) => h("b", null, String(value)) })
    expect(await text((await render(context([{ id: "p", component: Page }]))).body)).toContain("<b>5</b>")
  })

  test("useDeferred returns the settled value", async () => {
    const Page = () => h("b", null, useDeferred(fulfilled("v")))
    expect(await text((await render(context([{ id: "p", component: Page }]))).body)).toBe("<b>v</b>")
  })
})

describe("useData", () => {
  test("reads the data of the page entry; a layout gets null", async () => {
    const Layout = ({ children }: { children?: unknown }) =>
      h("main", null, h("i", null, JSON.stringify(useData())), children as never)
    const Page = () => h("b", null, JSON.stringify(useData()))
    const result = await render(
      context(
        [
          { id: "layout:default", component: Layout },
          { id: "blog", component: Page },
        ],
        { payload: { data: { blog: { post: "hi" } } } },
      ),
    )
    expect(result.body).toBe("<main><i>null</i><b>{&quot;post&quot;:&quot;hi&quot;}</b></main>")
  })

  test("useData(reads) gives each level the data of its own declaration, and a page that of its layout", async () => {
    const own = { post: read((input: { id: string }) => input.id, { id: param("id") }) }
    const above = { user: read(() => "") }
    const Layout = ({ children }: { children?: unknown }) =>
      h("main", null, h("i", null, String(useData(above).user)), children as never)
    const Page = () => h("b", null, `${String(useData(own).post)} ${String(useData(above).user)}`)
    const result = await render(
      context(
        [
          { id: "layout:default", component: Layout, reads: { user: { code: true } } },
          { id: "blog", component: Page, reads: { post: { code: true, i: { id: { "~p": "id" } } } } },
        ],
        { payload: { reads: { "layout:default": { user: "ada" }, blog: { post: "hi" } } } },
      ),
    )
    expect(result.body).toBe("<main><i>ada</i><b>hi ada</b></main>")
  })
})

describe("the router refresh", () => {
  test("on the server useRouter().refresh() resolves and revalidation is idle", async () => {
    let refreshed: Promise<void> | undefined
    const Probe = () => {
      const router = useRouter()
      refreshed = router.refresh()
      return h("p", null, `${router.revalidation}`)
    }
    expect((await render(context([{ id: "p", component: Probe }]))).body).toBe("<p>idle</p>")
    expect(await refreshed).toBeUndefined()
  })

  test("with a navigator, refresh() calls it and revalidation reads its state when accessed", async () => {
    const calls: string[] = []
    let state: NavigationState = { state: "idle", pending: false }
    const navigator = { get: () => state, subscribe: () => () => {}, refresh: async () => void calls.push("refresh") }
    let router!: RouterApi
    const Probe = () => {
      router = useRouter()
      return h("p", null, "x")
    }
    await render(context([{ id: "p", component: Probe }], { navigator } as Partial<RenderContext>))
    await router.refresh()
    expect(calls).toEqual(["refresh"])
    expect(router.revalidation).toBe("idle")
    state = { state: "idle", revalidation: "loading", pending: false }
    expect(router.revalidation).toBe("loading")
  })
})

describe("useNavigation pending", () => {
  const Probe = () => {
    const navigation = useNavigation()
    return h("p", null, `${navigation.state} ${navigation.pending}`)
  }
  const navigator = (pending: boolean) => ({
    get: (): NavigationState => ({ state: "loading", pending }),
    subscribe: () => () => {},
  })

  test("exposes pending from the navigator state, false when there is no navigator", async () => {
    expect(
      (await render(context([{ id: "p", component: Probe }], { navigator: navigator(true) } as Partial<RenderContext>)))
        .body,
    ).toBe("<p>loading true</p>")
    expect(
      (
        await render(
          context([{ id: "p", component: Probe }], { navigator: navigator(false) } as Partial<RenderContext>),
        )
      ).body,
    ).toBe("<p>loading false</p>")
    expect((await render(context([{ id: "p", component: Probe }]))).body).toBe("<p>idle false</p>")
  })

  test("reading pending counts as a read on the navigator's state; reading state alone does not", async () => {
    const Phase = () => h("p", null, useNavigation().state)
    const seen = { read: false }
    const state = Object.defineProperty({ state: "loading" } as NavigationState, "pending", {
      enumerable: true,
      get() {
        seen.read = true
        return true
      },
    })
    const at = { navigator: { get: () => state, subscribe: () => () => {} } } as Partial<RenderContext>
    expect((await render(context([{ id: "p", component: Phase }], at))).body).toBe("<p>loading</p>")
    expect(seen.read).toBe(false)
    expect((await render(context([{ id: "p", component: Probe }], at))).body).toBe("<p>loading true</p>")
    expect(seen.read).toBe(true)
  })
})

describe("useAction and useFormStatus", () => {
  const sent: unknown[] = []
  const add = Object.assign(
    async (input: string, init?: { signal?: AbortSignal }) => (
      sent.push([input, init?.signal instanceof AbortSignal]),
      `added ${input}`
    ),
    { id: "x", url: "/_hamur/fn/x", method: "POST" as const },
  ) as unknown as Handler<string, string>
  let action!: UseActionResult<string, string>
  const Probe = ({ refresh }: { refresh?: boolean }) => {
    action = useAction(add, { initial: "none", ...(refresh === undefined ? {} : { refresh }) })
    return h("p", null, `${action.state} ${action.pending} ${String(action.error)}`)
  }

  test("useAction renders its initial state, not pending, with no error", async () => {
    expect((await render(context([{ id: "p", component: Probe }]))).body).toBe("<p>none false undefined</p>")
  })

  test("run calls the function with the input and an abort signal, then refreshes the route's loaders unless refresh is false", async () => {
    const calls: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => void calls.push("refresh"),
    }
    sent.length = 0
    await render(context([{ id: "p", component: Probe }], { navigator } as Partial<RenderContext>))
    expect(await action.run("a")).toBe("added a")
    expect(sent).toEqual([["a", true]])
    expect(calls).toEqual(["refresh"])
    await render(
      context([{ id: "p", component: () => h(Probe, { refresh: false }) }], { navigator } as Partial<RenderContext>),
    )
    await action.run("b")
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
    let result!: UseActionResult<string, string>
    const using = (fn: Handler<string, string>, options: { refresh?: boolean }) =>
      render(
        context([{ id: "p", component: () => ((result = useAction(fn, options)), h("p", null)) }], {
          navigator,
        } as Partial<RenderContext>),
      )
    await using(add, {})
    await result.run("a")
    expect(log).toEqual(["refresh", "refreshed"])
    log.length = 0
    await using(add, { refresh: false })
    await result.run("b")
    expect(log).toEqual([])
    await using(read, {})
    await result.run("c")
    expect(log).toEqual(["call c"])
    log.length = 0
    await using(read, { refresh: true })
    await result.run("d")
    expect(log).toEqual(["call d", "refresh", "refreshed"])
  })

  test("useFormStatus is idle inside a Form and outside one on the server, and the Form marks no data-pending", async () => {
    const Status = () => {
      const status = useFormStatus()
      return h("i", null, `${status.pending} ${status.data} ${status.action}`)
    }
    const inside = (await render(context([{ id: "p", component: () => h(Form, {}, h(Status, null)) }]))).body as string
    expect(inside).toContain("<i>false null null</i>")
    expect(inside).not.toContain("data-pending")
    expect((await render(context([{ id: "p", component: Status }]))).body).toBe("<i>false null null</i>")
  })
})

describe("useAction after a post without JavaScript", () => {
  const save = Object.assign(async (input: string) => `saved ${input}`, {
    id: "save",
    url: "/_hamur/fn/save",
    method: "POST" as const,
  }) as unknown as Handler<string, string>
  const Probe = ({ instance }: { instance?: string }) => {
    const action = useAction(save, instance === undefined ? {} : { instance })
    return h(
      "p",
      null,
      JSON.stringify({
        state: action.state ?? null,
        failure: action.failure ? { status: action.failure.status, data: action.failure.data } : null,
        error: action.error?.message ?? null,
      }),
    )
  }
  const body = async (handlerState: unknown, instance?: string) =>
    String(
      (await render(context([{ id: "p", component: () => h(Probe, { instance }) }], { payload: { handlerState } })))
        .body,
    ).replaceAll("&quot;", '"')

  test("a value, a fail() and an error of the handler post are state, failure and error", async () => {
    expect(await body({ id: "save", value: "saved a" })).toBe('<p>{"state":"saved a","failure":null,"error":null}</p>')
    expect(await body({ id: "save", failure: { status: 422, data: { reason: "no" } } })).toContain(
      '"failure":{"status":422,"data":{"reason":"no"}}',
    )
    expect(await body({ id: "save", error: { status: 500, message: "boom" } })).toContain('"error":"boom"')
  })

  test("a result for another function or another instance is not shown", async () => {
    expect(await body({ id: "other", value: "x" })).toContain('"state":null')
    expect(await body({ id: "save", instance: "7", value: "x" })).toContain('"state":null')
    expect(await body({ id: "save", value: "x" }, "7")).toContain('"state":null')
    expect(await body({ id: "save", instance: "7", value: "x" }, "7")).toContain('"state":"x"')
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
  const Signup = () => {
    const form = useForm(signup)
    return h(
      "form",
      null,
      h("input", form.fields.email!.as("email")),
      h("i", null, `${form.pending} ${form.fields.email!.issues().length}`),
    )
  }
  const inputOf = (markup: string) =>
    Object.fromEntries(
      [...markup.match(/<input([^>]*)>/)![1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
    )

  test("after a failed post the field carries aria-invalid and the posted value", async () => {
    const markup = (await render(context([{ id: "signup", component: Signup }], { payload: failed }))).body as string
    expect(inputOf(markup)).toEqual({ name: "email", type: "email", value: "kept", "aria-invalid": "true" })
    expect(markup).toContain("<i>false 1</i>")
  })

  test("a page with no result renders plain fields", async () => {
    const markup = (await render(context([{ id: "signup", component: Signup }]))).body as string
    expect(inputOf(markup)).toEqual({ name: "email", type: "email" })
    expect(markup).toContain("<i>false 0</i>")
  })

  test("outside a Hamur app useForm throws", () => {
    const Bare = () => (useForm(signup), null)
    expect(() => renderToString(h(Bare, null))).toThrow("HAMUR_E4401 useForm() must be used inside a Hamur app")
  })
})

describe("error", () => {
  test("useError reads the error of the tree on the server", async () => {
    const Page = () => h("p", null, useError()?.message ?? "none")
    const error = { toJSON: () => ({ status: 418, message: "teapot" }) } as never
    const result = await render(
      context([{ id: "error", component: Page }], { tree: { components: [{ id: "error", component: Page }], error } }),
    )
    expect(result.body).toBe("<p>teapot</p>")
  })

  test("ErrorBoundary renders the fallback in place of the subtree that throws", async () => {
    const Bad = (): never => {
      throw new Error("boom")
    }
    const Page = () =>
      h(
        "main",
        null,
        h(ErrorBoundary, { fallback: ({ error }) => h("i", null, `caught ${(error as Error).message}`) }, h(Bad, null)),
        h("b", null, "after"),
      )
    expect((await render(context([{ id: "p", component: Page }]))).body).toBe(
      "<main><i>caught boom</i><b>after</b></main>",
    )
  })

  test("ErrorBoundary with the app's maskError gets the masked error, and an app's HamurError as thrown", async () => {
    const state = createState()
    const app = {
      state,
      maskError: (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 })),
    } as unknown as AppContext
    const seen: unknown[] = []
    const show = ({ error }: { error: unknown }) => (seen.push(error), h("i", null, (error as Error).message))
    const Bad = (): never => {
      throw new Error("kaboom")
    }
    const Teapot = (): never => {
      throw createError({ status: 418, message: "teapot" })
    }
    const Page = () =>
      h(
        "main",
        null,
        h(ErrorBoundary, { fallback: show }, h(Bad, null)),
        h(ErrorBoundary, { fallback: show }, h(Teapot, null)),
      )
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe(
      "<main><i>Internal Server Error</i><i>teapot</i></main>",
    )
    expect(Object.values(state.dump())).toEqual([
      { name: "HamurError", message: "Internal Server Error" },
      { name: "HamurError", message: "teapot" },
    ])
    expect(seen.every((error) => error instanceof Error)).toBe(true)
  })

  test("ErrorBoundary renders its children when nothing throws", async () => {
    const Page = () => h(ErrorBoundary, { fallback: () => "failed" }, h("b", null, "ok"))
    expect((await render(context([{ id: "p", component: Page }]))).body).toBe("<b>ok</b>")
  })
})

describe("useAsyncData", () => {
  test("the server waits for a lazy entry and dumps it", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Page = () => {
      const { data, status } = useAsyncData<string>("lazy", async () => "slow", { lazy: true, default: () => "none" })
      return h("p", null, `${status} ${data}`)
    }
    const app = { asyncData } as unknown as AppContext
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>success slow</p>")
    expect(asyncData.dump()).toEqual({ lazy: { data: "slow" } })
  })

  test("a getter key is read on every render", async () => {
    const asyncData = createAsyncData({ initial: { "post:a": { data: "A" }, "post:b": { data: "B" } } })
    let slug = "a"
    const Page = () =>
      h(
        "p",
        null,
        useAsyncData<string>(
          () => `post:${slug}`,
          async () => slug.toUpperCase(),
        ).data,
      )
    const app = { asyncData } as unknown as AppContext
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>A</p>")
    slug = "b"
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>B</p>")
  })
})

describe("useAsyncData in the browser", () => {
  test("is pending from its first render; watch, refresh and execute run the latest handler; clear, abort and immediate behave", async () => {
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
        k: ["initial", "refresh:manual", "refresh:manual", "watch", "refresh:hook", "refresh:hook"],
        j: ["initial", "refresh:hook"],
      },
      firstStatuses: ["pending", "success"],
      afterWatch: [1, 2],
      afterRefresh: [1, 2, 3, 3],
      cleared: { status: "idle", requests: 4 },
      afterClear: { status: "success", page: 3, requests: 1 },
      aborted: ["/slow/a true", "/slow/b false"],
      idle: { status: "idle", requests: 0 },
      executed: { status: "success", requests: 1 },
      hasPosts: false,
      handlerFirst: [1, 2],
      handlerRefreshed: [1, 1, 2, 2],
      handlerKeys: 2,
      handlerKeyed: { calls: 5, shown: 3, keys: true },
    })
  })

  test("useFetch takes immediate and dedupe", () => {
    const typed = () => useFetch("/x", { immediate: false, dedupe: "defer" })
    // @ts-expect-error dedupe is "cancel" or "defer"
    const wrong = () => useFetch("/x", { dedupe: "later" })
    expect([typed, wrong].every((fn) => typeof fn === "function")).toBe(true)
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
  const shown = (current: { id: number }) => () => h("p", null, useAsyncData(post, current).data?.title)
  const app = (asyncData = createAsyncData({ ssr: true })) => ({
    asyncData,
    app: { asyncData } as unknown as AppContext,
  })
  beforeEach(() => void (calls.length = 0))

  test("two components with the same input make one call, and the payload key is asyncDataKey(fn, input)", async () => {
    const { asyncData, app: appContext } = app()
    const Layout = ({ children }: { children?: ComponentChildren }) => h("main", null, shown({ id: 1 })(), children)
    expect(
      (
        await render(
          context(
            [
              { id: "l", component: Layout },
              { id: "p", component: shown({ id: 1 }) },
            ],
            { app: appContext },
          ),
        )
      ).body,
    ).toBe("<main><p>post 1</p><p>post 1</p></main>")
    expect(calls).toEqual(['getPost {"id":1} true'])
    expect(Object.keys(asyncData.dump())).toEqual([asyncDataKey(post, { id: 1 })])
  })

  test("a changed input fetches and keys anew", async () => {
    const { asyncData, app: appContext } = app()
    await render(context([{ id: "p", component: shown({ id: 1 }) }], { app: appContext }))
    await render(context([{ id: "p", component: shown({ id: 2 }) }], { app: appContext }))
    expect(calls).toEqual(['getPost {"id":1} true', 'getPost {"id":2} true'])
    expect(Object.keys(asyncData.dump()).sort()).toEqual(
      [asyncDataKey(post, { id: 1 }), asyncDataKey(post, { id: 2 })].sort(),
    )
  })

  test("a getter input is read again on every render", async () => {
    const { app: appContext } = app()
    let id = 1
    const Page = () => h("p", null, useAsyncData(post, () => ({ id })).data?.title)
    expect((await render(context([{ id: "p", component: Page }], { app: appContext }))).body).toBe("<p>post 1</p>")
    id = 2
    expect((await render(context([{ id: "p", component: Page }], { app: appContext }))).body).toBe("<p>post 2</p>")
  })

  test("the entry hydrates from the payload with no second call", async () => {
    const asyncData = createAsyncData({
      initial: { [asyncDataKey(post, { id: 1 })]: { data: { title: "from payload" } } },
    })
    expect(
      (
        await render(
          context([{ id: "p", component: shown({ id: 1 }) }], { app: { asyncData } as unknown as AppContext }),
        )
      ).body,
    ).toBe("<p>from payload</p>")
    expect(calls).toEqual([])
  })

  test("no input with options: the second argument is the input, never the options", async () => {
    const { asyncData, app: appContext } = app()
    const Page = () => h("p", null, useAsyncData(list, undefined, { lazy: true }).data?.join(","))
    expect((await render(context([{ id: "p", component: Page }], { app: appContext }))).body).toBe("<p>a,b</p>")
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
      return h("p", null, `${lazy.data?.title} ${short.data?.title} ${entry.data?.title}`)
    }
    await render(context([{ id: "p", component: Page }], { app: appContext }))
    expect(asyncData.isLazy(asyncDataKey(post, { id: 1 }))).toBe(true)
    expect(asyncData.isLazy(asyncDataKey(post, { id: 2 }))).toBe(false)
    expect((await render(context([{ id: "p", component: Page }], { app: appContext }))).body).toBe(
      "<p>post 1 post 2 post 1</p>",
    )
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
  test("reads the request cookie through the app's jar on the server", async () => {
    const Page = () => h("p", null, useCookie("theme")[0] ?? "none")
    const app = { cookies: { get: () => "dark", set: () => {}, subscribe: () => () => {} } } as never
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>dark</p>")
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
      const [prefs] = useCookie<{ theme: string }>("prefs")
      const [missing] = useCookie("missing", { default: () => ({ n: 0 }) })
      return h("p", null, `${prefs?.theme} ${missing.n}`)
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>dark 0</p>")
  })

  test("the value is T | undefined without default and T with it", () => {
    const typed = () => {
      const plain = useCookie<{ n: number }>("a")[0]
      const withDefault = useCookie<{ n: number }>("a", { default: () => ({ n: 0 }) })[0]
      const raw = useCookie("a")[0]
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
      return h("p", null, `${config.public.site} ${config.app.baseURL} ${config.app.buildAssetsDir}`)
    }
    const app = {
      config: { public: { site: "x" }, runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_hamur/" } },
    } as never
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>x /base/ /_hamur/</p>")
  })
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
    const Page = () => h(Link, { to: { name: "blog-slug", params: { slug: "x" } } }, "Post")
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
      h(
        Fragment,
        null,
        h(Link, { to: "/about" }, "About"),
        h(Link, { to: "/" }, "Home"),
        h(Link, { to: "https://example.com/x" }, "Ext"),
        h(Link, { to: "?page=2" }, "Query"),
        h(Link, { to: "#top" }, "Hash"),
      )
    expect(
      hrefsOf((await render(context([{ id: "p", component: Page }], { baseURL: "/base/" }))).body as string),
    ).toEqual(BASED_HREFS)
  })

  test("useRouter prefixes string targets with baseURL and passes named and absolute targets unchanged", async () => {
    const calls: unknown[][] = []
    let ran = false
    const Page = () => {
      const router = useRouter()
      if (!ran) {
        ran = true
        router.navigate("/about")
        router.replace("/", { scroll: false })
        router.prefetch("/blog?x=1")
        router.navigate({ name: "blog-slug", params: { slug: "x" } })
        router.navigate("https://example.com/" as string)
        router.prefetch("#top")
      }
      return null
    }
    await render(
      context([{ id: "p", component: Page }], {
        baseURL: "/base/",
        navigator: recordingNavigator(calls),
      } as Partial<RenderContext>),
    )
    expect(calls).toEqual(BASED_CALLS)
  })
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
      return h("p", null, String(id))
    }
    expect(
      (await render(context([{ id: "p", component: Page }], { app: { asyncData, fetch } as unknown as AppContext })))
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
    await expect(render(context([{ id: "p", component: () => h(Navigate, { to: "/b" }) }]))).rejects.toMatchObject({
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
      h(
        "p",
        null,
        `${useRequestURL().host}|${useRequestHeader("accept-language")}|${Object.keys(useRequestHeaders(["cookie", "x-none"])).join(",")}|${useRequestEvent() === app.event}|${useRequestFetch() === app.fetch}`,
      )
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
      const [, setHeader] = useResponseHeader("x-a")
      setHeader("1")
      return h(
        "p",
        null,
        "own markup",
        h(HttpHeader, { name: "x-b", value: "2" }),
        h(HttpStatusCode, { code: 410, text: "Gone Away" }),
      )
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>own markup</p>")
    expect([
      event.response.status,
      event.response.statusText,
      event.response.headers.get("x-a"),
      event.response.headers.get("x-b"),
      event.response.headers.get("x-c"),
    ]).toEqual([410, "Gone Away", "1", "2", null])
  })

  test("without an event they do nothing", async () => {
    const app = {} as never as AppContext
    const Page = () => {
      setResponseStatus(404)
      const [value, set] = useResponseHeader("x-a")
      set("1")
      return h("p", null, String(value))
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
      write = entry.setData
      const missing = useAsyncDataEntry("none")
      return h("p", null, `${JSON.stringify(entry.data)}|${String(missing.data)}`)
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
      const [, set] = useState("count", () => 0)
      set(5)
      clearState("count")
      return h("p", null, "x")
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
      return h("p", null, "x")
    }
    await render(context([{ id: "p", component: Page }], { app }))
    await Promise.resolve()
    expect(calls).toEqual(["a"])
  })
})

test("useRouter().resolve() of a named route gives its href", async () => {
  let href: string | undefined
  const Probe = () => {
    href = useRouter().resolve({ name: "users-id", params: { id: 1 } } as never).href
    return h("p", null, "x")
  }
  await render(context([{ id: "p", component: Probe }]))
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
      return h("p", null, `${useCookie("theme", { decode: String })[0]} ${config.theme.dark}`)
    }
    const draw = async () =>
      (
        await (async (body) => (typeof body === "string" ? body : new Response(body).text()))(
          (await render(context([{ id: "p", component: Page }], { app }))).body,
        )
      ).replace(/<!--.*?-->/g, "")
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
  const p = (content: string) => h("p", null, content)
  const show = async (app: AppContext, Page: () => ComponentChildren) =>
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

describe("useRouteData and useMatches", () => {
  const matched = [
    { name: "parent", path: "/p", meta: {} },
    { name: "child", path: "/p/:id", meta: {} },
  ]
  const data = { parent: { title: "Parent" }, child: { title: "Child" }, other: { title: "Other" } }
  const show = async (component: () => ComponentChildren, overrides: Partial<RenderContext> = {}) =>
    String((await render(context([{ id: "layout:default", component }], overrides))).body)
  const layout = () => {
    const matches = useMatches()
    const other = useRouteData("other" as never)
    const nope = useRouteData("nope" as never)
    const child = useRouteData("child" as never) as { title: string }
    const own = useData()
    const titles = matches.map((entry) => entry.data?.title).join(",")
    const params = matches
      .map((entry) =>
        Object.entries(entry.params)
          .map(([name, value]) => `${name}=${value}`)
          .join("&"),
      )
      .join(";")
    return h("p", null, `${titles}|${String(other)}|${String(nope)}|${child.title}|${JSON.stringify(own)}|${params}`)
  }

  test("a layout shows the titles of the matched routes, the data of a route in the chain, nothing for a route that is not matched, and its own useData stays scoped", async () => {
    const body = await show(layout, { route: route({ matched, params: { id: "7" } }), payload: { data } })
    expect(body).toBe("<p>Parent,Child|undefined|undefined|Child|null|;id=7</p>")
  })

  test("a matched route without data has data undefined and keeps its params", async () => {
    const body = await show(layout, {
      route: route({ matched, params: { id: "1" } }),
      payload: { data: { child: { title: "Child" } } },
    })
    expect(body).toBe("<p>,Child|undefined|undefined|Child|null|;id=1</p>")
  })
})

describe("useLayoutSegment, useLayoutSegments and outlet context", () => {
  const matched = [
    { name: "blog", path: "/blog", meta: {} },
    { name: "blog-slug", path: "/blog/:slug", meta: {} },
  ]
  const at = (url: string) => route({ path: url, matched, params: { slug: "hello" } })
  const seen = (label: string) => h("i", null, `${label}=${useLayoutSegment()}:${useLayoutSegments().join("/")}`)
  const Layout = ({ children }: { children?: ComponentChildren }) => h("div", null, seen("layout"), children)
  const Blog = ({ children }: { children?: ComponentChildren }) => h("div", null, seen("blog"), children)
  const Post = () => seen("post")
  const entries = [
    { id: "layout:default", component: Layout },
    { id: "blog", component: Blog },
    { id: "blog-slug", component: Post },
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
    expect(await show(entries, "/blog")).toContain("<i>layout=blog:blog</i>")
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
    const of = (slot: string) => h("i", null, `${slot}=${useLayoutSegment(slot)}:${useLayoutSegments(slot).join("/")}`)
    const Slotted = () => h("div", null, of("team"), of("modal"), of("fallback"), of("nope"))
    const body = await show([{ id: "blog", component: Slotted, outlets: slots }], "/blog/other")
    expect(body).toContain("<i>team=hello:hello</i>")
    expect(body).toContain("<i>modal=photo:photo/7</i>")
    expect(body).toContain("<i>fallback=null:</i>")
    expect(body).toContain("<i>nope=null:</i>")
  })

  test("the context of the nearest Outlet reaches the entries below it", async () => {
    const Leaf = () => h("b", null, useOutletContext<{ user: string }>().user)
    const Mid = () => h("div", null, h(Leaf, null), h(Outlet, { context: "inner" }))
    const Top = () => h("div", null, h(Outlet, { context: { user: "ada" } }))
    const Bottom = () => h("u", null, useOutletContext<string>())
    const body = await show([
      { id: "layout:default", component: Top },
      { id: "blog", component: Mid },
      { id: "blog-slug", component: Bottom },
    ])
    expect(body).toBe("<div><div><b>ada</b><u>inner</u></div></div>")
  })
})

describe("useMarkdownPage", () => {
  const markdownPage = {
    frontmatter: { title: "Intro" },
    headings: [{ depth: 2, id: "first", text: "First" }],
    toc: [{ id: "first", text: "First", depth: 2, children: [] }],
  }
  const Layout = ({ children }: { children?: ComponentChildren }) =>
    h(
      "div",
      null,
      `${
        useMarkdownPage()
          ?.toc.map((link) => link.text)
          .join("|") ?? "none"
      }`,
      children,
    )
  const Page = () => h("p", null, `${useMarkdownPage()?.frontmatter.title ?? "none"}`)
  const show = async (page?: typeof markdownPage) =>
    String(
      (
        await render(
          context([
            { id: "layout:default", component: Layout },
            { id: "intro", component: Page, ...(page ? { markdownPage: page } : {}) },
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
      return h("p", null, `${current.status}|${current.renderMode}|${current.error?.status ?? "none"}`)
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
  const Page = ({ run }: { run?: boolean }) => {
    const form = useForm(hang)
    const action = useAction(hang, { instance: 7 })
    if (run) void action.run({ email: "a" })
    const shown = useOptimistic(["row"], (current, pending) => [...current, ...pending.map(() => "saving")])
    return h(
      "form",
      null,
      h("input", form.fields.email.as("email")),
      h("i", null, `${form.pending} ${form.for(7).pending} ${form.fields.email.issues().length} ${shown.length}`),
    )
  }
  const page = async (overrides: object, run?: boolean) =>
    String(
      (await render(context([{ id: "p", component: () => h(Page, { run }) }], overrides as Partial<RenderContext>)))
        .body,
    )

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
    const head = makeHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    const Page = () => {
      useServerSeoMeta({ ogTitle: "OG" })
      useHeadSafe({
        link: [
          { rel: "icon", href: "javascript:alert(1)" },
          { rel: "icon", href: "/i.png" },
        ],
      })
      const { data } = useAsyncData<string>("a", async () => "A")
      return h("p", null, data ?? "loading")
    }
    expect((await render(context([{ id: "p", component: Page }], { app, head }))).body).toBe("<p>A</p>")
    expect(head.render().head).toEqual([
      '<meta property="og:title" content="OG" data-hamur-head="s">',
      '<link rel="icon" href="/i.png" data-hamur-head>',
    ])
  })
})

describe("head components", () => {
  test("each component pushes one entry for its lifetime and renders nothing; one in a branch that is off adds no tag", async () => {
    const head = makeHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    const Page = (props: { show?: boolean }) =>
      h(
        Fragment,
        null,
        h(HeadTitle, { title: "About", template: "%s | Site" }),
        h(HeadMeta, { name: "description", content: "x" }),
        h(HeadLink, { rel: "canonical", href: "https://example.com/about" }),
        h(HeadScript, { type: "application/ld+json", innerHTML: "{}" }),
        h(HeadStyle, { innerHTML: "p{color:red}" }),
        h(HtmlAttrs, { lang: "en" }),
        h(BodyAttrs, { class: "dark" }),
        props.show ? h(HeadMeta, { name: "robots", content: "noindex" }) : null,
        h("p", null, "page"),
      )
    expect((await render(context([{ id: "p", component: Page }], { app, head }))).body).toBe("<p>page</p>")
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
    const head2 = makeHead()
    await render(context([{ id: "p", component: Page, props: { show: true } }], { app, head: head2 }))
    expect(head2.render().head.join("")).toContain('<meta name="robots" content="noindex" data-hamur-head>')
  })
})

describe("route boundaries", () => {
  const Layout = ({ children }: { children?: ComponentChildren }) => h("div", null, h("nav", null, "nav"), children)
  const Broken = (): never => {
    throw createError({ status: 500, message: "page broke" })
  }
  const Boundary = ({ error, clearError }: { error: { message: string; status: number }; clearError: () => void }) =>
    h("section", null, `boundary ${error.status} ${error.message} ${useError()?.message} ${typeof clearError}`)
  const tree = (page: unknown) =>
    [
      { id: "dash", component: Layout, boundary: { error: Boundary } },
      { id: "dash-broken", component: page, boundary: { error: Boundary } },
    ] as RenderContext["tree"]["components"]

  test("a page that throws renders the boundary inside the layout, with the error's status and payload.boundary", async () => {
    const { event, app } = responseApp()
    const payload: Record<string, unknown> = {}
    const result = await render(context(tree(Broken), { app, payload, route: route({ name: "dash-broken" }) }))
    expect(result.body).toBe("<div><nav>nav</nav><section>boundary 500 page broke page broke function</section></div>")
    expect(event.response.status).toBe(500)
    expect(payload.status).toBe(500)
    expect((payload.boundary as { id: string }).id).toBe("dash-broken:error")
  })

  test("a throw with fatal: true is not caught", async () => {
    const Fatal = (): never => {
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
    const entries = tree(() => h(Navigate, { to: "/b" }))
    await expect(render(context(entries, { app }))).rejects.toMatchObject({ to: "/b", status: 302 })
    expect(masked).toEqual([])
    expect(event.response.status).toBe(200)
  })

  test("a cookie the page set before it rendered Navigate stays on the response", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const Page = () => {
      event.response.headers.append("set-cookie", "c565=1; Path=/")
      return h(Navigate, { to: "/b" })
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
    const result = await render(
      context([
        { id: "dash", component: Layout },
        { id: "dash-broken:error", caught: "error", component: Boundary, props: { error, clearError: () => {} } },
      ]),
    )
    expect(result.body).toBe("<div><nav>nav</nav><section>boundary 500 from load from load function</section></div>")
  })

  test("an error the boundary itself throws reaches no boundary above it", async () => {
    const Throwing = (): never => {
      throw new Error("boundary broke")
    }
    const entries = tree(Broken)
    entries[1] = { ...entries[1]!, boundary: { error: Throwing } }
    await expect(render(context(entries))).rejects.toThrow("boundary broke")
  })

  test("a page that throws a 404 renders the not-found component, not the route boundary, with payload.boundary <route>:not-found", async () => {
    const Missing = (): never => {
      throw createError({ status: 404, message: "no item" })
    }
    const { event, app } = responseApp()
    const payload: Record<string, unknown> = {}
    const entries = [
      { id: "dash", component: Layout },
      { id: "dash-broken", component: Missing, boundary: { error: Broken, notFound: Boundary } },
    ] as RenderContext["tree"]["components"]
    const result = await render(context(entries, { app, payload, route: route({ name: "dash-broken" }) }))
    expect(String(result.body)).toBe(
      "<div><nav>nav</nav><section>boundary 404 no item no item function</section></div>",
    )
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
    expect(String(outlet.body)).toBe(
      "<div><nav>nav</nav><section>boundary 404 Not Found Not Found function</section></div>",
    )
    const root = await render(
      context([{ id: ":not-found", caught: "not-found", component: Boundary, props: { error, clearError: () => {} } }]),
    )
    expect(String(root.body)).toContain("<section>boundary 404 Not Found Not Found function</section>")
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
      h(
        "div",
        null,
        h(Link, { to: "..", relative: "route" }, "up"),
        h(Link, { to: "./edit", relative: "route" }, "edit"),
        h(Link, { to: "./edit" }, "plain"),
        h("p", null, useResolvedPath("./edit", { relative: "route" })),
      )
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
    h(
      "div",
      null,
      h(Time, { datetime, locale: "en-US", timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }),
      h(Time, { datetime }),
      h(Time, { datetime: new Date(datetime), locale: "en", relative: true }),
    )
  const Extra = () => h(Time, { datetime, locale: "en-US", year: "numeric", class: "note" })
  const show = async (Page: () => ComponentChildren, app: AppContext) =>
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

import { EXPECTED_SCENARIOS } from "../../../tests/utils/transition-scenarios.ts"

test("an update reaches the core as DOM mutations: a page swap, a layout swap, a turned-off page transition and an update with no element", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/transition-client.ts")], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual(EXPECTED_SCENARIOS)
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
  const show = async (Page: () => ComponentChildren) =>
    (await render(context([{ id: "p", component: Page }], { app: serverApp() }))).body as string

  test("the server renders the bar with no style attribute", async () => {
    const html = await show(() => h(LoadingIndicator, { color: "red", height: 5 }))
    expect(html).toMatch(/^<div[^>]*data-hamur-loading-indicator[^>]*><\/div>$/)
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain("style")
  })

  test("useLoadingIndicator() gives the state and the four methods", async () => {
    const Probe = () => {
      const indicator = useLoadingIndicator()
      return h(
        "p",
        null,
        `${Object.keys(indicator).sort().join(",")}|${indicator.progress}|${indicator.isLoading}|${indicator.error}|${typeof indicator.start}`,
      )
    }
    expect(await show(Probe)).toBe("<p>clear,error,finish,isLoading,progress,set,start|0|false|false|function</p>")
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
  const show = async (app: ReturnType<typeof makeApp>, Page: () => ComponentChildren) =>
    (await render(context([{ id: "p", component: Page }], { app }))).body as string

  test("the server renders the route announcer as the one region, with no style attribute", async () => {
    const html = await show(appWith(undefined, true), () => h(RouteAnnouncer, {}))
    expect(html.match(/<div/g)).toHaveLength(1)
    for (const part of ['id="__hamur_announcer"', 'aria-live="polite"', 'aria-atomic="true"', 'role="status"'])
      expect(html).toContain(part)
    expect(html).not.toContain("style")
    expect(html).toMatch(/><\/div>$/)
  })

  test("politeness assertive in the config gives aria-live assertive and role alert, and the prop pins it", async () => {
    const html = await show(appWith({ politeness: "assertive" }, true), () => h(RouteAnnouncer, {}))
    expect(html).toContain('aria-live="assertive"')
    expect(html).toContain('role="alert"')
    const off = await show(appWith(undefined, true), () => h(RouteAnnouncer, { politeness: "off" }))
    expect(off).toContain('aria-live="off"')
    expect(off).not.toContain("role=")
  })

  test("useRouteAnnouncer().polite() is the next announcement", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useRouteAnnouncer>
    const Page = () => {
      announcer = useRouteAnnouncer()
      return h(RouteAnnouncer, {})
    }
    expect(await show(app, Page)).toMatch(/><\/div>$/)
    expect(Object.keys(announcer).sort()).toEqual(["assertive", "message", "polite", "politeness", "set"])
    announcer.polite("Results")
    await Bun.sleep(70)
    expect(await show(app, Page)).toMatch(/aria-live="polite"[^>]*>Results<\/div>$/)
  })

  test("useAnnouncer().assertive() fills the assertive region and leaves the polite one empty", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useAnnouncer>
    const Page = () => {
      announcer = useAnnouncer()
      return h(Announcer, null)
    }
    await show(app, Page)
    announcer.assertive("Saved")
    await Bun.sleep(70)
    const html = await show(app, Page)
    expect(html).toMatch(/<div id="__hamur_announcer_polite" aria-live="polite"[^>]*role="status"><\/div>/)
    expect(html).toMatch(/<div id="__hamur_announcer_assertive" aria-live="assertive"[^>]*role="alert">Saved<\/div>/)
  })

  test("useAnnouncer({ politeness }) is the default of set, and the server renders both regions empty", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useAnnouncer>
    const Page = () => {
      announcer = useAnnouncer({ politeness: "assertive" })
      return h(Announcer, null)
    }
    await show(app, Page)
    announcer.set("Failed")
    await Bun.sleep(70)
    expect(await show(app, Page)).toMatch(/aria-live="assertive"[^>]*role="alert">Failed<\/div>$/)
    expect(await show(appWith(undefined, true), Page)).toMatch(/role="status"><\/div><div[^>]*role="alert"><\/div>$/)
  })
})

import { transitionName } from "./index.ts"

const HERO_STYLE = /style="[^"]*view-transition-name:\s*hero;?[^"]*"/

describe("transitionName", () => {
  test("the server HTML of an element using it carries view-transition-name", async () => {
    const body = (await render(context([{ id: "p", component: () => h("div", transitionName("hero"), "x") }])))
      .body as string
    expect(body).toMatch(HERO_STYLE)
  })

  test("a name that is not a CSS identifier throws", () => {
    expect(() => transitionName("1x")).toThrow('transitionName("1x") is not a CSS identifier')
  })
})

describe("renderComponent", () => {
  const islandContext = () => ({
    app: makeApp({ state: makeState(), config: { public: {} }, head: makeHead() }),
    url: new URL("http://localhost/post"),
    route: route({ name: "post", path: "/post", fullPath: "/post" }),
    baseURL: "/",
    idPrefix: "i0",
  })

  test("renders a component with its props as a root of its own", async () => {
    const Counter = ({ start }: { start: number }) => h("button", { type: "button" }, `count ${start}`)
    const { html } = await renderComponent(Counter, { start: 2 }, islandContext())
    expect(html).toContain("count 2")
  })

  test("a Link to a named route inside an island is HAMUR_E4402: an island ships no route table", async () => {
    const Island = () => h(Link, { to: { name: "blog-slug", params: { slug: "x" } } }, "Post")
    await expect(renderComponent(Island, {}, islandContext())).rejects.toThrow(
      'HAMUR_E4402 Link to the route "blog-slug" cannot render in an island; give it a path',
    )
  })

  test("a Link inside an island takes the href its context gives for a path", async () => {
    const Island = () => h(Link, { to: "/a" }, "A")
    const ctx = { ...islandContext(), href: (path: string) => `/shown${path}` }
    expect((await renderComponent(Island, {}, ctx)).html).toContain('href="/shown/a"')
  })

  test("useId inside an island counts under the island's uid, so two islands on a page never share an id", async () => {
    const Field = () => {
      const id = useId()
      return h("label", { id }, "field")
    }
    const first = await renderComponent(Field, {}, islandContext())
    const second = await renderComponent(Field, {}, { ...islandContext(), idPrefix: "i1" })
    expect(first.html).toContain('id="Pi0-0"')
    expect(second.html).toContain('id="Pi1-0"')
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

describe("MarkdownTree", () => {
  test("renders the Markdown AST on the server, an internal link through Link", async () => {
    const Page = () => h(MarkdownTree, { value: MARKDOWN_AST })
    expectMarkdownHtml((await render(context([{ id: "p", component: Page }]))).body as string)
  })

  test("never sets a DOM property, style, key or ref from a prop; html nodes only with html", async () => {
    const page = async (component: () => unknown) => (await render(context([{ id: "p", component }]))).body as string
    expectPropertyHtml(await page(() => h(MarkdownTree, { value: PROPERTY_AST })))
    expect(
      await page(() => h(MarkdownTree, { value: ["root", {}, ["html", {}, "<b>raw</b>"]], raw: (raw: string) => raw })),
    ).toContain('<hamur-html style="display:contents"><b>raw</b></hamur-html>')
  })

  test("a component node renders its component with props as written, children and a prop per named slot", async () => {
    const Alert = ({
      type,
      title,
      children,
    }: {
      type: string
      title?: ComponentChildren
      children?: ComponentChildren
    }) => h("div", { "data-type": type }, h("div", { class: "title" }, title), h("div", { class: "body" }, children))
    const Badge = ({ color, children }: { color: string; children?: ComponentChildren }) =>
      h("span", { "data-color": color }, children)
    const Page = () => h(MarkdownTree, { value: COMPONENT_AST, components: { alert: Alert, badge: Badge } })
    expectComponentHtml((await render(context([{ id: "p", component: Page }]))).body as string)
  })
})

describe("an OG component template", () => {
  test("renders for its page with the title and inline style, no comment and no hydration key", async () => {
    const html = await renderOgComponent(
      renderComponent,
      ({ title }: { title: string }) => h("div", { style: "display:flex;color:#fff" }, h("h1", null, title)),
      { title: "A" },
      { page: "blog/a", origin: "https://og.hamur.invalid", baseURL: "/" },
    )
    expect(html).toContain("A")
    expect(html).toMatch(/style="[^"]*color:\s*#fff/)
    expect(html).not.toContain("<!--")
    expect(html).not.toContain("data-hk")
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

test("an island's RootBoundary fails the island: app:error hears source island with its name, not a render failure of the page", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/island-error-client.ts")], {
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
    app: makeApp({ state: makeState(), config: { public: {} }, head: makeHead() }),
    route: route({ name: "post", path: "/post", fullPath: "/post" }),
    baseURL: "/",
    idPrefix: "i0",
  }
  const { islandElement } = await import("./context.ts")
  const routerOn = (context: Parameters<typeof islandElement>[2]) => {
    let router: RouterApi | undefined
    const Probe = () => {
      router = useRouter()
      return null
    }
    renderToString(islandElement(Probe, {}, context))
    return router!
  }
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

test("an island reference writes the server's attributes but uid, ssr and slot-uid, keys its element by the island's key, and connects the islands once", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/island-reference-client.ts")], {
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
      replaced: true,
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
