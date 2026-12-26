import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import * as adapterIndex from "./index.ts"
import {
  Teleport,
  computed,
  createRenderer,
  createSSRApp,
  defineComponent,
  h,
  inject,
  isReactive,
  isRef,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onServerPrefetch,
  reactive,
  ref,
  useId,
} from "vue"
import type { App, Ref, SetupContext, VNode } from "vue"
import { renderToString } from "vue/server-renderer"
import type {
  AdapterIslandEntry,
  AdapterServerEntry,
  ClientContext,
  NavigationState,
  RenderContext,
  ResolvedRoute,
  RouterApi,
} from "hamur/adapter"
import { createError, isHamurError, withBase } from "hamur/app"
import { nameNavigateTo } from "../../hamur/src/app/island-navigate.ts"
import { stringify } from "../../hamur/src/shared/serialize.ts"
import { setIslandNavigateError } from "../../hamur/src/app/island-target.ts"
import { createFetch } from "hamur/server"
import {
  asyncDataKey,
  createAppContext,
  createAsyncData,
  createHead,
  createState,
  locationHref,
  setNavigateTarget,
} from "hamur/adapter"
import type { AppContext } from "hamur/app"
import adapter from "./adapter.ts"
import { pendingRuns } from "hamur/adapter"
import { useOptimistic, useResolvedPath, type LinkSlot } from "./index.ts"
import DefaultErrorPage from "./components/DefaultErrorPage.vue"
import { AppKey, HeadKey, createRoot } from "./context.ts"
import { plainState } from "./plain-state.ts"
import { deepToValue } from "./async-data.ts"
import type { Handler } from "hamur/adapter"
import {
  type UseActionResult,
  type UseAsyncDataResult,
  navigateTo,
  Await,
  useDeferred,
  ClientOnly,
  Navigate,
  defineLink,
  ErrorBoundary,
  Form,
  Link,
  Outlet,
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
  useHead,
  useLink,
  useLinkStatus,
  useNavigation,
  useRoute,
  useRouter,
  useRuntimeConfig,
  useSeoMeta,
} from "./index.ts"
import { HttpHeader, HttpStatusCode, setResponseStatus, useResponseHeader } from "./index.ts"
import { callOnce, clearState, useAsyncDataEntry, useState } from "./index.ts"
import { useHeadSafe, useServerSeoMeta } from "./index.ts"
import { BodyAttrs, HeadLink, HeadMeta, HeadScript, HeadStyle, HeadTitle, HtmlAttrs } from "./index.ts"
import { createUseAsyncData, createUseFetch, useLazyAsyncData, useLazyFetch, useMatches } from "./index.ts"
import { useLayoutSegment, useLayoutSegments, useMarkdownPage, useOutletContext } from "./index.ts"
import { fetchKey } from "hamur/adapter"
import {
  createAppContext as makeApp,
  createAsyncData as makeAsyncData,
  createHead as makeHead,
  createState as makeState,
} from "hamur/adapter"
import { useRequestEvent, useRequestFetch, useRequestHeader, useRequestHeaders, useRequestURL } from "./index.ts"
import { hydrate, update } from "./runtime/client.ts"
import { render, renderComponent } from "./runtime/server.ts"
import { renderOgComponent } from "../../og-image/src/server/component.ts"
import { afterAll, beforeAll, setSystemTime } from "bun:test"
import { Time } from "./index.ts"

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

describe("adapter", () => {
  test("describes vue", () => {
    expect(adapter.name).toBe("vue")
    expect(adapter.extensions).toEqual([".vue"])
    expect(adapter.peers).toEqual(["vue"])
    expect(
      adapter.plugins?.({ target: "client", dev: false, hmr: false, rootDir: import.meta.dir, buildDir: "" }),
    ).toHaveLength(1)
  })
})

describe("render", () => {
  const Page = () => h("h1", "Hello")

  test("returns a string when not streaming", async () => {
    const result = await render(context([{ id: "index", component: Page }]))
    expect(result.body).toBe("<h1>Hello</h1>")
  })

  describe("streaming", () => {
    const later = (ms: number, fail = false) => ({
      async setup() {
        await new Promise((resolve) => setTimeout(resolve, ms))
        if (fail) throw new Error("late failure")
        return () => h("p", "slow done")
      },
    })
    const shellWith = (child: unknown) => () => h("main", [h("h1", "shell"), h(child as never)])

    test("the adapter buffers by default", () => {
      expect(adapter.stream).toBe(false)
    })

    test("a page that streams gets a ReadableStream", async () => {
      const result = await render(context([{ id: "index", component: Page }], { stream: true }))
      expect(result.body).toBeInstanceOf(ReadableStream)
      expect(await text(result.body)).toBe("<h1>Hello</h1>")
    })

    test("the shell arrives before an async setup resolves", async () => {
      let settled = false
      const slow = later(200)
      const child = {
        async setup() {
          const view = await slow.setup()
          settled = true
          return view
        },
      }
      const result = await render(context([{ id: "p", component: shellWith(child) }], { stream: true }))
      expect(settled).toBe(false)
      const reader = (result.body as ReadableStream<Uint8Array>).getReader()
      const decoder = new TextDecoder()
      const shell = decoder.decode((await reader.read()).value)
      expect(shell).toContain("<h1>shell</h1>")
      expect(shell).not.toContain("slow done")
      let rest = ""
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
        rest += decoder.decode(chunk.value)
      expect(settled).toBe(true)
      expect(rest).toContain("<p>slow done</p>")
    })

    test("the components of a document that streams are named before the answer starts, behind async data too, and a file that fails rejects the render", async () => {
      const run = Bun.spawn(
        [
          "bun",
          "--preload",
          join(import.meta.dir, "../../../tests/utils/vue-sfc.ts"),
          join(import.meta.dir, "test/document-stream.ts"),
        ],
        { stdout: "pipe", stderr: "pipe" },
      )
      const [out, err, code] = await Promise.all([
        new Response(run.stdout).text(),
        new Response(run.stderr).text(),
        run.exited,
      ])
      expect(err).toBe("")
      expect(code).toBe(0)
      expect(JSON.parse(out)).toEqual({
        direct: { names: ["alert"], html: "<main><h1>shell</h1><aside>alert</aside></main>" },
        behindData: { names: ["badge"], html: "<main><h1>shell</h1><i>badge</i></main>" },
        failed: "no such file",
      })
    })

    test("a throw in the shell rejects the render", async () => {
      const Bad = (): never => {
        throw new Error("shell failed")
      }
      await expect(render(context([{ id: "p", component: Bad }], { stream: true }))).rejects.toThrow("shell failed")
    })

    test("a late error is masked, ends the stream and is not an unhandled rejection", async () => {
      const unhandled: unknown[] = []
      const listener = (reason: unknown) => void unhandled.push(reason)
      process.on("unhandledRejection", listener)
      try {
        const seen: unknown[] = []
        const app = {
          maskError: (error: unknown) => (seen.push(error), createError({ status: 500 })),
        } as unknown as AppContext
        const result = await render(
          context([{ id: "p", component: shellWith(later(20, true)) }], { app, stream: true }),
        )
        const body = await text(result.body)
        await new Promise((resolve) => setTimeout(resolve, 50))
        expect(body).toContain("<h1>shell</h1>")
        expect(body).not.toContain("slow done")
        expect(seen).toHaveLength(1)
        expect(unhandled).toEqual([])
      } finally {
        process.off("unhandledRejection", listener)
      }
    })
  })

  test("nests layouts around pages through the default slot and passes props", async () => {
    const Layout = {
      props: ["title"],
      setup:
        (props: { title?: string }, { slots }: { slots: { default?: () => VNode[] } }) =>
        () =>
          h("main", [h("h2", props.title), ...(slots.default?.() ?? [])]),
    }
    const result = await render(
      context([
        { id: "layout", component: Layout, props: { title: "Docs" } },
        { id: "index", component: Page },
      ]),
    )
    expect(result.body).toBe("<main><h2>Docs</h2><h1>Hello</h1></main>")
  })

  test("useRoute reads the route of the render context", async () => {
    const Page = {
      setup: () => {
        const { path, params, name } = useRoute()
        return () => h("p", `${name} ${path} ${String(params.slug)}`)
      },
    }
    const result = await render(
      context([{ id: "blog", component: Page }], {
        route: route({ name: "blog-slug", path: "/blog/hi", params: { slug: "hi" } }),
      }),
    )
    expect(result.body).toBe("<p>blog-slug /blog/hi hi</p>")
  })

  test("useRoute outside a Hamur app throws", async () => {
    const Bare = { setup: () => () => h("p", useRoute().path) }
    await expect(renderToString(createSSRApp(Bare))).rejects.toThrow(
      "HAMUR_E4104 useRoute() must be used inside a Hamur app",
    )
  })
})

describe("Link", () => {
  const viewTransitionOf = (markup: string) =>
    markup.match(/data-hamur-view-transition(?:="([^"]*)")?/)?.[1] ??
    (markup.includes("data-hamur-view-transition") ? "" : null)
  const html = async (node: () => unknown) =>
    text((await render(context([{ id: "p", component: { setup: () => node } }]))).body)

  test('a javascript: target renders href="#" and a mailto: target is kept', async () => {
    expect(await html(() => h(Link, { to: "javascript:alert(1)" as string }, () => "X"))).toBe(
      '<a href="#" data-hamur-prefetch="hover visible tap"><!--[-->X<!--]--></a>',
    )
    expect(await html(() => h(Link, { to: "mailto:a@b.c" }, () => "M"))).toBe(
      '<a href="mailto:a@b.c" data-hamur-prefetch="hover visible tap"><!--[-->M<!--]--></a>',
    )
  })

  test("renders a plain anchor with prefetch data attribute", async () => {
    expect(await html(() => h(Link, { to: "/about" }, () => "About"))).toBe(
      '<a href="/about" data-hamur-prefetch="hover visible tap"><!--[-->About<!--]--></a>',
    )
  })

  test("viewTransition renders data-hamur-view-transition", async () => {
    expect(viewTransitionOf(await html(() => h(Link, { to: "/a", viewTransition: true }, () => "A")))).toBe("")
    expect(
      viewTransitionOf(
        await html(() => h(Link, { to: "/a", viewTransition: { types: ["slide", "fast"] } }, () => "A")),
      ),
    ).toBe("slide fast")
    expect(viewTransitionOf(await html(() => h(Link, { to: "/a", viewTransition: false }, () => "A")))).toBe("false")
    expect(viewTransitionOf(await html(() => h(Link, { to: "/a" }, () => "A")))).toBeNull()
  })

  test("pendingClass renders data-hamur-pending-class, nothing by default, the class given otherwise", async () => {
    const pendingOf = (markup: string) => {
      const found = markup.match(/data-hamur-pending-class(?:="([^"]*)")?/)
      return found ? (found[1] ?? "") : null
    }
    expect(pendingOf(await html(() => h(Link, { to: "/a" }, () => "A")))).toBeNull()
    expect(pendingOf(await html(() => h(Link, { to: "/a", pendingClass: "busy" }, () => "A")))).toBe("busy")
    expect(pendingOf(await html(() => h(Link, { to: "/a", pendingClass: "" }, () => "A")))).toBe("")
  })

  test("useLinkStatus is { pending } as a ref: true in the Link the navigation is going to, false in another and outside any Link", async () => {
    const Status = {
      setup: () => {
        const status = useLinkStatus()
        return () => h("i", `${Object.keys(status).join()} ${status.pending.value}`)
      },
    }
    const loading = {
      get: (): NavigationState => ({ state: "loading", pending: false, to: "/a" }),
      subscribe: () => () => {},
    }
    const body = async (node: () => unknown, overrides?: Partial<RenderContext>) =>
      text((await render(context([{ id: "p", component: { setup: () => node } }], overrides))).body)
    expect(
      await body(() => h(Link, { to: "/a" }, () => h(Status)), { navigator: loading } as Partial<RenderContext>),
    ).toContain("<i>pending true</i>")
    expect(
      await body(() => h(Link, { to: "/b" }, () => h(Status)), { navigator: loading } as Partial<RenderContext>),
    ).toContain("<i>pending false</i>")
    expect(await body(() => h(Status), { navigator: loading } as Partial<RenderContext>)).toBe("<i>pending false</i>")
    expect(await body(() => h(Link, { to: "/a" }, () => h(Status)))).toContain("<i>pending false</i>")
  })

  test("replace and prefetch triggers", async () => {
    expect(await html(() => h(Link, { to: "/a", replace: true, prefetchOn: "visibility" }, () => "A"))).toContain(
      'data-hamur-prefetch="visible" data-hamur-replace',
    )
    expect(await html(() => h(Link, { to: "/a", prefetchOn: "interaction" }, () => "A"))).toContain(
      'data-hamur-prefetch="hover"',
    )
    expect(
      await html(() => h(Link, { to: "/a", prefetchOn: { visibility: true, interaction: true } }, () => "A")),
    ).toContain('data-hamur-prefetch="hover visible"')
    expect(await html(() => h(Link, { to: "/a", prefetch: false }, () => "A"))).toContain('data-hamur-prefetch="none"')
    expect(await html(() => h(Link, { to: "/a", noPrefetch: true }, () => "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap"><!--[-->A<!--]--></a>',
    )
    expect(await html(() => h(Link, { to: "/a", href: "/b" }, () => "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap"><!--[-->A<!--]--></a>',
    )
    expect(await html(() => h(Link, { to: "/a", prefetch: "hover" as never }, () => "A"))).toContain(
      'data-hamur-prefetch="hover visible tap"',
    )
  })

  test("forwards other props", async () => {
    expect(await html(() => h(Link, { to: "/a", class: "nav" }, () => "A"))).toContain('class="nav"')
  })

  test('external renders rel="external" and data-hamur-prefetch="false", so no ancestor turns its prefetch on', async () => {
    expect(await html(() => h(Link, { to: "/a", external: true }, () => "A"))).toBe(
      '<a rel="external" href="/a" data-hamur-prefetch="false"><!--[-->A<!--]--></a>',
    )
    expect(await html(() => h(Link, { to: "/a", external: true, rel: "nofollow" }, () => "A"))).toContain(
      'rel="external nofollow"',
    )
  })

  test('another origin or target="_blank" gets rel="noopener noreferrer" unless rel or noRel is given', async () => {
    const relOf = (markup: string) => markup.match(/ ?rel="([^"]*)"/)?.[1] ?? null
    expect(relOf(await html(() => h(Link, { to: "https://x.dev" }, () => "A")))).toBe("noopener noreferrer")
    expect(relOf(await html(() => h(Link, { to: "/a", target: "_blank" }, () => "A")))).toBe("noopener noreferrer")
    expect(relOf(await html(() => h(Link, { to: "/a", target: "_blank", rel: "nofollow" }, () => "A")))).toBe(
      "nofollow",
    )
    expect(relOf(await html(() => h(Link, { to: "https://x.dev", noRel: true }, () => "A")))).toBeNull()
    expect(relOf(await html(() => h(Link, { to: "/a" }, () => "A")))).toBeNull()
    expect(await html(() => h(Link, { to: "/a", target: "_blank", download: "" }, () => "A"))).toContain(
      'target="_blank"',
    )
  })

  test("prefetchedClass and scroll={false} render their attributes and nothing otherwise", async () => {
    const markup = await html(() =>
      h(Link, { to: "/a", prefetchedClass: "ready", scroll: false, keepFocus: true }, () => "A"),
    )
    expect(markup).toContain('data-hamur-prefetched-class="ready"')
    expect(markup).toContain('data-hamur-scroll="false"')
    expect(markup).toContain(" data-hamur-keepfocus>")
    expect(await html(() => h(Link, { to: "/a", scroll: true }, () => "A"))).toBe(
      '<a href="/a" data-hamur-prefetch="hover visible tap"><!--[-->A<!--]--></a>',
    )
  })

  test("app.trailingSlash: always gives the href the slash form", async () => {
    const Page = { setup: () => () => h(Link, { to: "/about" }, () => "A") }
    expect(
      hrefsOf(
        await text(
          (
            await render(
              context([{ id: "p", component: Page }], { href: (to) => `${typeof to === "string" ? to : "/"}/` }),
            )
          ).body,
        ),
      ),
    ).toEqual(["/about/"])
  })

  test("a scoped default slot with custom gets the LinkSlot and renders only what it returns; a button navigates", async () => {
    const calls: unknown[][] = []
    let slot!: LinkSlot
    const Page = {
      setup: () => () =>
        h(
          Link,
          { to: "/b", replace: true, scroll: false, custom: true },
          { default: (link: LinkSlot) => ((slot = link), h("button", { onClick: link.navigate }, "Go")) },
        ),
    }
    const markup = await text(
      (
        await render(
          context([{ id: "p", component: Page }], {
            baseURL: "/base/",
            navigator: recordingNavigator(calls),
            route: route({ path: "/b", matched: [{ name: "b", path: "/b", meta: {} }] }),
          } as Partial<RenderContext>),
        )
      ).body,
    )
    expect(markup).toContain("<button>Go</button>")
    expect(markup).not.toContain("<a")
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
    const page = async (node: () => unknown, overrides: Partial<RenderContext> = {}) =>
      text((await render(context([{ id: "p", component: { setup: () => node } }], overrides))).body)

    test('app.link.exactActiveClass: on renders class="on" on the exact-active link, and the other defaults stay', async () => {
      const markup = await page(() => h(Link, { to: "/about" }, () => "A"), {
        ...here,
        ...withApp({ exactActiveClass: "on" }),
      })
      expect(markup).toContain('class="router-link-active on"')
      expect(await page(() => h(Link, { to: "/about" }, () => "A"), here)).toContain(
        'class="router-link-active router-link-exact-active"',
      )
    })

    test("a Link with no app.link renders what it rendered before", async () => {
      expect(await page(() => h(Link, { to: "/a" }, () => "A"), withApp({}))).toBe(
        '<a href="/a" data-hamur-prefetch="hover visible tap"><!--[-->A<!--]--></a>',
      )
    })

    test("app.link.prefetchOn render and prefetchDelay reach every Link without the prop; a prop wins", async () => {
      const app = withApp({ prefetchOn: "render", prefetchDelay: 50 })
      const markup = await page(() => h(Link, { to: "/a" }, () => "A"), app)
      expect(markup).toContain('data-hamur-prefetch="render"')
      expect(markup).toContain('data-hamur-prefetch-delay="50"')
      const own = await page(() => h(Link, { to: "/a", prefetchOn: "tap", prefetchDelay: 0 }, () => "A"), app)
      expect(own).toContain('data-hamur-prefetch="tap"')
      expect(own).not.toContain("data-hamur-prefetch-delay")
      const both = await page(
        () => h(Link, { to: "/a", prefetchOn: { interaction: true, tap: true }, prefetchDelay: 80 }, () => "A"),
        withApp({}),
      )
      expect(both).toContain('data-hamur-prefetch="hover tap"')
      expect(both).toContain('data-hamur-prefetch-delay="80"')
    })

    test("app.link sets pendingClass, prefetchedClass, prefetch and externalRelAttribute; a prop wins", async () => {
      const app = withApp({
        pendingClass: "busy",
        prefetchedClass: "ready",
        prefetch: false,
        externalRelAttribute: "noreferrer",
      })
      const markup = await page(() => h(Link, { to: "/a" }, () => "A"), app)
      expect(markup).toContain('data-hamur-prefetch="none"')
      expect(markup).toContain('data-hamur-pending-class="busy"')
      expect(markup).toContain('data-hamur-prefetched-class="ready"')
      expect(await page(() => h(Link, { to: "https://x.dev" }, () => "A"), app)).toContain('rel="noreferrer"')
      const own = await page(
        () => h(Link, { to: "/a", pendingClass: "mine", prefetchOn: "visibility", prefetchedClass: "own" }, () => "A"),
        app,
      )
      expect(own).toContain('data-hamur-prefetch="visible"')
      expect(own).toContain('data-hamur-pending-class="mine"')
      expect(own).toContain('data-hamur-prefetched-class="own"')
      expect(
        await page(() => h(Link, { to: "https://x.dev" }, () => "A"), withApp({ externalRelAttribute: false })),
      ).not.toContain("rel=")
    })

    test("defineLink sets defaults over app.link and a prop still wins", async () => {
      const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })
      const markup = await page(
        () => [h(NavLink, { to: "/about" }, () => "A"), h(NavLink, { to: "/about", activeClass: "own" }, () => "B")],
        { ...here, ...withApp({ activeClass: "app", exactActiveClass: "on" }) },
      )
      expect(markup).toContain('class="current on"')
      expect(markup).toContain('data-hamur-prefetch="visible"')
      expect(markup).toContain('class="own on"')
    })

    test("a MyButtonLink built on useLink gets aria-current and navigates without a document request", async () => {
      const calls: unknown[][] = []
      let slot!: LinkSlot
      const MyButtonLink = {
        props: ["to"],
        setup: (props: { to: string }) => {
          const link = useLink(() => props.to, { replace: true })
          return () => ((slot = link.value), h("a", slot.attrs, "Go"))
        },
      }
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
      const Reader = {
        setup: () => {
          const link = useLink("/b")
          return () => ((slot = link.value), null)
        },
      }
      await page(() => h(Reader), withApp({ prefetchOn: "visibility", pendingClass: "busy" }))
      expect(slot.attrs).toEqual({ href: "/b", "data-hamur-prefetch": "visible", "data-hamur-pending-class": "busy" })
    })
  })
})

const at = async (path: string, matched: ResolvedRoute["matched"], query: ResolvedRoute["query"] = {}) => {
  const links = () =>
    h("div", null, [
      h(Link, { to: "/about", class: "nav" }, () => "A"),
      h(Link, { to: "/" }, () => "B"),
      h(Link, { to: "/nested" }, () => "C"),
      h(Link, { to: "/about?c=1", activeClass: "on", exactActiveClass: "here", ariaCurrentValue: "step" }, () => "D"),
      h(Link, { to: "https://example.com/about" }, () => "E"),
      h(Link, { to: "/about?c=1#f", "aria-current": "location" }, () => "F"),
      h(Link, { to: "/about?c=2" }, () => "G"),
    ])
  return text(
    (
      await render(
        context([{ id: "p", component: { setup: () => links } }], { route: route({ path, matched, query }) }),
      )
    ).body,
  )
}

describe("Form", () => {
  const form = async (props: Record<string, unknown>, overrides: Partial<RenderContext> = {}) =>
    text(
      (
        await render(
          context(
            [{ id: "p", component: { setup: () => () => h(Form, props, () => h("input", { name: "title" })) } }],
            { route: route({ path: "/todos", fullPath: "/todos?q=1#top" }), ...overrides },
          ),
        )
      ).body,
    )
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
    expect(markup).toContain('<input name="title">')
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
    expect(attributes(await form({ class: "todo", id: "f" }))).toMatchObject({ class: "todo", id: "f" })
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

describe("ClientOnly", () => {
  test("renders the fallback slot on the server", async () => {
    const Page = {
      setup: () => () => h(ClientOnly, null, { default: () => h("b", "now"), fallback: () => h("i", "wait") }),
    }
    const result = await render(context([{ id: "p", component: Page }]))
    expect(await text(result.body)).toContain("<i>wait</i>")
  })

  test("renders nothing without a fallback", async () => {
    const Page = { setup: () => () => h("div", [h(ClientOnly, null, { default: () => h("b", "now") })]) }
    const result = await render(context([{ id: "p", component: Page }]))
    expect(await text(result.body)).not.toContain("<b>")
  })
})

describe("Await and useDeferred (10 section 2.5)", () => {
  const fulfilled = <T>(value: T) => Object.assign(Promise.resolve(value), { status: "fulfilled", value })
  const rejected = (reason: unknown) => {
    const promise = Promise.reject(reason)
    promise.catch(() => {})
    return Object.assign(promise, { status: "rejected", reason })
  }
  const later = (value: string, ms: number) => new Promise<string>((resolve) => setTimeout(() => resolve(value), ms))

  const awaiting = (resolve: Promise<string>, withError = false) => ({
    setup: () => () =>
      h(
        Await as never,
        { resolve },
        {
          default: ({ value }: { value: string }) => h("b", value),
          fallback: () => h("i", "loading"),
          ...(withError ? { error: ({ error }: { error: Error }) => h("u", error.message) } : {}),
        },
      ),
  })

  test("is exported", () => {
    expect(typeof Await).toBe("object")
    expect(typeof useDeferred).toBe("function")
  })

  test("a pending value waits in place: no fallback in the HTML, the value after it settles", async () => {
    const result = await render(context([{ id: "p", component: awaiting(later("ready", 30)) }]))
    const body = await text(result.body)
    expect(body).toContain("<b>ready</b>")
    expect(body).not.toContain("loading")
  })

  test("a settled value renders in place", async () => {
    const result = await render(context([{ id: "p", component: awaiting(fulfilled("ready")) }]))
    expect(await text(result.body)).toContain("<b>ready</b>")
  })

  test("a rejection renders the error slot", async () => {
    const result = await render(
      context([{ id: "p", component: awaiting(rejected(new Error("Internal Server Error")), true) }]),
    )
    expect(await text(result.body)).toContain("<u>Internal Server Error</u>")
  })

  test("useDeferred awaits the value in an async setup", async () => {
    const Page = {
      async setup() {
        const value = await useDeferred(fulfilled("v"))
        return () => h("b", value)
      },
    }
    const result = await render(context([{ id: "p", component: Page }]))
    expect(await text(result.body)).toContain("<b>v</b>")
  })
})

describe("teleports", () => {
  const Page = {
    setup: () => () =>
      h("main", [
        h(Teleport, { to: "#teleports" }, [h("p", { id: "m" }, "x")]),
        h(Teleport, { to: "body" }, [h("b", "y")]),
      ]),
  }

  test("returns ssrContext.teleports keyed by the target", async () => {
    const result = await render(context([{ id: "p", component: Page }]))
    expect(result.teleports).toEqual({
      "#teleports": '<!--teleport start anchor--><p id="m">x</p><!--teleport anchor-->',
      body: "<!--teleport start anchor--><b>y</b><!--teleport anchor-->",
    })
    expect(result.body).not.toContain('id="m"')
  })

  test("returns no teleports for a page without a Teleport", async () => {
    const result = await render(context([{ id: "p", component: () => h("h1", "Hello") }]))
    expect("teleports" in result).toBe(false)
  })
})

describe("useData", () => {
  test("useData(reads) gives each level the data of its own declaration, and a page that of its layout", async () => {
    const own = { post: read((input: { id: string }) => input.id, { id: param("id") }) }
    const above = { user: read(() => "") }
    const Layout = {
      setup: (_: unknown, { slots }: { slots: { default?: () => VNode[] } }) => {
        const data = useData(above)
        return () => h("main", [h("i", String(data.value.user)), ...(slots.default?.() ?? [])])
      },
    }
    const Page = {
      setup: async () => {
        const post = useData(own)
        const user = useData(above)
        expect((await post).value).toEqual({ post: "hi" })
        return () => h("b", `${String(post.value.post)} ${String(user.value.user)}`)
      },
    }
    const result = await render(
      context(
        [
          { id: "layout:default", component: Layout, reads: { user: { code: true } } },
          { id: "blog", component: Page, reads: { post: { code: true, i: { id: { "~p": "id" } } } } },
        ],
        { payload: { reads: { "layout:default": { user: "ada" }, blog: { post: "hi" } } } },
      ),
    )
    expect(await text(result.body)).toBe("<main><i>ada</i><b>hi ada</b></main>")
  })
})

interface MemoryNode {
  tag?: string
  text?: string
  comment?: boolean
  children: MemoryNode[]
  parent: MemoryNode | null
}

const memoryRenderer = createRenderer<MemoryNode, MemoryNode>({
  createElement: (tag) => ({ tag, children: [], parent: null }),
  createText: (text) => ({ text, children: [], parent: null }),
  createComment: (text) => ({ text, comment: true, children: [], parent: null }),
  setText: (node, text) => void (node.text = text),
  setElementText: (node, text) => void (node.children = text ? [{ text, children: [], parent: node }] : []),
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    const at = anchor ? parent.children.indexOf(anchor) : -1
    parent.children.splice(at < 0 ? parent.children.length : at, 0, node)
    node.parent = parent
  },
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = null
  },
  parentNode: (node) => node.parent,
  nextSibling: (node) => (node.parent ? (node.parent.children[node.parent.children.indexOf(node) + 1] ?? null) : null),
  patchProp: () => {},
})

const serialize = (node: MemoryNode): string =>
  node.comment
    ? ""
    : node.tag
      ? `<${node.tag}>${node.children.map(serialize).join("")}</${node.tag}>`
      : (node.text ?? "")

describe("the router refresh", () => {
  test("on the server useRouter().refresh() resolves and revalidation is idle", async () => {
    let refreshed: Promise<void> | undefined
    const Probe = {
      setup() {
        const router = useRouter()
        refreshed = router.refresh()
        return () => h("p", `${router.revalidation}`)
      },
    }
    expect(await text((await render(context([{ id: "p", component: Probe }]))).body)).toBe("<p>idle</p>")
    expect(await refreshed).toBeUndefined()
  })

  test("with a navigator, refresh() calls it and revalidation reads its state when accessed", async () => {
    const calls: string[] = []
    let state: NavigationState = { state: "idle", revalidation: "loading", pending: false }
    const navigator = { get: () => state, subscribe: () => () => {}, refresh: async () => void calls.push("refresh") }
    let router!: RouterApi
    const Probe = {
      setup() {
        router = useRouter()
        return () => h("p", String(router.revalidation))
      },
    }
    expect(
      await text(
        (await render(context([{ id: "p", component: Probe }], { navigator } as Partial<RenderContext>))).body,
      ),
    ).toBe("<p>loading</p>")
    await router.refresh()
    expect(calls).toEqual(["refresh"])
    expect(router.revalidation).toBe("loading")
    state = { state: "idle", pending: false }
    expect(router.revalidation).toBe("idle")
  })
})

describe("useNavigation pending", () => {
  const Probe = {
    setup() {
      const navigation = useNavigation()
      return () => h("p", `${navigation.value.state} ${navigation.value.pending}`)
    },
  }
  const navigator = (pending: boolean) => ({
    get: (): NavigationState => ({ state: "loading", pending }),
    subscribe: () => () => {},
  })
  const body = async (overrides?: Partial<RenderContext>) =>
    text((await render(context([{ id: "p", component: Probe }], overrides))).body)

  test("exposes pending from the navigator state, false when there is no navigator", async () => {
    expect(await body({ navigator: navigator(true) } as Partial<RenderContext>)).toBe("<p>loading true</p>")
    expect(await body({ navigator: navigator(false) } as Partial<RenderContext>)).toBe("<p>loading false</p>")
    expect(await body()).toBe("<p>idle false</p>")
  })

  test("reading pending counts as a read on the navigator's state; reading state alone does not", async () => {
    const Phase = {
      setup() {
        const navigation = useNavigation()
        return () => h("p", navigation.value.state)
      },
    }
    const seen = { read: false }
    const state = Object.defineProperty({ state: "loading" } as NavigationState, "pending", {
      enumerable: true,
      get() {
        seen.read = true
        return true
      },
    })
    const at = { navigator: { get: () => state, subscribe: () => () => {} } } as Partial<RenderContext>
    expect(await text((await render(context([{ id: "p", component: Phase }], at))).body)).toBe("<p>loading</p>")
    expect(seen.read).toBe(false)
    expect(await body(at)).toBe("<p>loading true</p>")
    expect(seen.read).toBe(true)
  })
})

describe("update", () => {
  test("an Outlet follows the tree when the entries below it change", async () => {
    const Root = { setup: () => () => h("div", [h("p", "root"), h(Outlet)]) }
    const Layout = {
      setup:
        (_: unknown, { slots }: { slots: { default?: () => VNode[] } }) =>
        () =>
          h("main", [h("header", "layout"), ...(slots.default?.() ?? [])]),
    }
    const Home = () => h("h1", "Home")
    const Bare = () => h("h1", "Bare")
    const root = createRoot(
      context([
        { id: "app:root", component: Root },
        { id: "layout:default", component: Layout },
        { id: "index", component: Home },
      ]),
    )
    const app = memoryRenderer.createApp(root.component)
    root.install(app)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    expect(serialize(container)).toBe(
      "<body><div><p>root</p><main><header>layout</header><h1>Home</h1></main></div></body>",
    )
    root.update(
      context(
        [
          { id: "app:root", component: Root },
          { id: "bare", component: Bare },
        ],
        { route: route({ name: "bare", path: "/bare" }) },
      ),
    )
    await nextTick()
    expect(serialize(container)).toBe("<body><div><p>root</p><h1>Bare</h1></div></body>")
    root.update(
      context([
        { id: "app:root", component: Root },
        { id: "layout:default", component: Layout },
        { id: "index", component: Home },
      ]),
    )
    await nextTick()
    expect(serialize(container)).toBe(
      "<body><div><p>root</p><main><header>layout</header><h1>Home</h1></main></div></body>",
    )
  })

  test("an entry mounts again when its key changes and keeps its instance when the key stays", async () => {
    let created = 0
    const Page = { setup: () => (created++, () => h("h1", "page")) }
    const entry = (key?: string) => ({ id: "page", component: Page, ...(key === undefined ? {} : { key }) })
    const root = createRoot(context([entry("a")]))
    const app = memoryRenderer.createApp(root.component)
    root.install(app)
    app.mount({ tag: "body", children: [], parent: null })
    await nextTick()
    expect(created).toBe(1)
    for (const [key, expected] of [
      ["a", 1],
      ["b", 2],
      [undefined, 3],
      [undefined, 3],
    ] as const) {
      root.update(context([entry(key)]))
      await nextTick()
      expect(created).toBe(expected)
    }
  })

  test("update to a page with an async setup keeps the old page until it resolves, then resolves with the page in the container", async () => {
    const Layout = {
      setup:
        (_: unknown, { slots }: { slots: { default?: () => VNode[] } }) =>
        () =>
          h("main", slots.default?.()),
    }
    const Home = () => h("h1", "Home")
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const Late = {
      async setup() {
        await gate
        return () => h("h1", "Await ok")
      },
    }
    const root = createRoot(
      context([
        { id: "layout:default", component: Layout },
        { id: "index", component: Home },
      ]),
    )
    const app = memoryRenderer.createApp(root.component)
    root.install(app)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    let resolved = false
    const updated = root
      .update(
        context(
          [
            { id: "layout:default", component: Layout },
            { id: "late", component: Late },
          ],
          { route: route({ name: "late", path: "/late" }) },
        ),
      )
      .then(() => (resolved = true))
    await Bun.sleep(20)
    expect(resolved).toBe(false)
    expect(serialize(container)).toBe("<body><main><h1>Home</h1></main></body>")
    release()
    await updated
    expect(serialize(container)).toBe("<body><main><h1>Await ok</h1></main></body>")
    await root.update(
      context([
        { id: "layout:default", component: Layout },
        { id: "index", component: Home },
      ]),
    )
    expect(serialize(container)).toBe("<body><main><h1>Home</h1></main></body>")
  })
})

describe("useAsyncData", () => {
  test("the server prefetches a lazy entry and dumps it", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Page = {
      setup() {
        const { data, status } = useAsyncData<string>("lazy", async () => "slow", { lazy: true, default: () => "none" })
        return () => h("p", `${status.value} ${data.value}`)
      },
    }
    const app = { asyncData } as unknown as AppContext
    expect(await text((await render(context([{ id: "p", component: Page }], { app }))).body)).toBe(
      "<p>success slow</p>",
    )
    expect(asyncData.dump()).toEqual({ lazy: { data: "slow" } })
  })

  test("a getter key switches the instance to the new key", async () => {
    const asyncData = createAsyncData()
    const slug = ref("a")
    const calls: string[] = []
    let refresh: () => Promise<void> = async () => {}
    const Page = {
      setup() {
        const result = useAsyncData<string>(
          () => `post:${slug.value}`,
          async () => {
            calls.push(slug.value)
            return `data of ${slug.value}`
          },
        )
        refresh = result.refresh
        return () => h("p", `${result.status.value} ${result.data.value}`)
      },
    }
    const app = memoryRenderer.createApp(Page)
    app.provide(AppKey, { asyncData } as unknown as AppContext)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      await nextTick()
    }
    await settle()
    expect(serialize(container)).toBe("<body><p>success data of a</p></body>")
    slug.value = "b"
    await nextTick()
    expect(serialize(container)).toBe("<body><p>pending undefined</p></body>")
    await settle()
    expect(serialize(container)).toBe("<body><p>success data of b</p></body>")
    await refresh()
    expect(calls).toEqual(["a", "b", "b"])
    asyncData.clear("post:a")
    await asyncData.refresh("post:b")
    await settle()
    expect(serialize(container)).toBe("<body><p>success data of b</p></body>")
    app.unmount()
  })

  test("getCachedData receives initial, refresh:manual, watch and refresh:hook", async () => {
    const asyncData = createAsyncData()
    const causes: Record<string, string[]> = { k: [], j: [] }
    const track =
      (name: string) =>
      (_key: string, _app: Omit<AppContext, "head">, { cause }: { cause: string }) => (
        causes[name]!.push(cause),
        undefined
      )
    const tick = ref(0)
    let result: ReturnType<typeof useAsyncData<string>> | undefined
    const Page = {
      setup() {
        result = useAsyncData<string>("c:k", async () => "k", { watch: [tick], getCachedData: track("k") })
        useAsyncData<string>("c:j", async () => "j", { getCachedData: track("j") })
        return () => h("p", "-")
      },
    }
    const app = memoryRenderer.createApp(Page)
    const context = { asyncData } as unknown as AppContext
    app.provide(AppKey, context)
    app.mount({ tag: "body", children: [], parent: null } as MemoryNode)
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      await nextTick()
    }
    await settle()
    await result!.refresh()
    await result!.execute()
    tick.value = 1
    await settle()
    await context.asyncData.refreshHook("c:k")?.()
    await Promise.all(context.asyncData.hookedKeys().map((key: string) => context.asyncData.refreshHook(key)?.()))
    expect(causes).toEqual({
      k: ["initial", "refresh:manual", "refresh:manual", "watch", "refresh:hook", "refresh:hook"],
      j: ["initial", "refresh:hook"],
    })
    app.unmount()
  })

  test("a shared useFetch entry keeps fetching its own url after another instance moves on", async () => {
    const asyncData = createAsyncData()
    const fetch = spyOn(globalThis, "fetch").mockImplementation((async (input: string) =>
      Response.json({ id: input.split("/").pop() })) as typeof globalThis.fetch)
    try {
      const id = ref("1")
      let refreshB: () => Promise<void> = async () => {}
      const A = {
        setup: () => {
          const { data } = useFetch<{ id: string }>(() => `/api/item/${id.value}`)
          return () => h("a", data.value?.id ?? "-")
        },
      }
      const B = {
        setup: () => {
          const result = useFetch<{ id: string }>("/api/item/1")
          refreshB = result.refresh
          return () => h("b", result.data.value?.id ?? "-")
        },
      }
      const app = memoryRenderer.createApp({ setup: () => () => h("div", [h(A), h(B)]) })
      app.provide(AppKey, { asyncData } as unknown as AppContext)
      const container: MemoryNode = { tag: "body", children: [], parent: null }
      app.mount(container)
      const settle = async () => {
        for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
        await nextTick()
      }
      await settle()
      id.value = "2"
      await settle()
      await refreshB()
      await settle()
      expect(serialize(container)).toBe("<body><div><a>2</a><b>1</b></div></body>")
      expect(asyncData.get("$fetch:GET:/api/item/1")?.data).toEqual({ id: "1" })
      app.unmount()
    } finally {
      fetch.mockRestore()
    }
  })
})

describe("useFetch after its component unmounted", () => {
  test("refresh() and execute() fetch the current url and query, warn about nothing, and leave no entry", async () => {
    const asyncData = createAsyncData()
    const requests: string[] = []
    const fetch = (async (url: string, options?: { query?: Record<string, unknown> }) => {
      requests.push(`${url} ${JSON.stringify(options?.query)}`)
      return { ok: true }
    }) as unknown as AppContext["fetch"]
    const page = ref(1)
    let result!: ReturnType<typeof useFetch>
    const Page = {
      setup() {
        result = useFetch("/api/list", { query: () => ({ page: page.value }) })
        return () => h("p", String(result.status.value))
      },
    }
    const app = memoryRenderer.createApp(Page)
    app.provide(AppKey, { asyncData, fetch } as unknown as AppContext)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      app.mount(container)
      await new Promise((resolve) => setTimeout(resolve, 0))
      await result.refresh()
      expect(requests).toEqual(['/api/list {"page":1}', '/api/list {"page":1}'])
      app.unmount()
      await Promise.resolve()
      expect(Object.keys(asyncData.dump())).toEqual([])
      page.value = 2
      await expect(result.refresh()).resolves.toBeUndefined()
      await expect(result.execute()).resolves.toBeUndefined()
      expect(requests.slice(2)).toEqual(['/api/list {"page":2}', '/api/list {"page":2}'])
      await Promise.resolve()
      await Promise.resolve()
      expect(asyncData.has('$fetch:GET:/api/list:{"query":{"page":1}}')).toBe(false)
      expect(asyncData.has('$fetch:GET:/api/list:{"query":{"page":2}}')).toBe(false)
      expect(Object.keys(asyncData.dump())).toEqual([])
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})

describe("useFetch signal, execute and immediate", () => {
  test("a key switch aborts the pending run's signal; execute fetches an immediate: false entry", async () => {
    const asyncData = createAsyncData()
    const requests: Array<{ url: string; signal?: AbortSignal }> = []
    const fetch = Object.assign(
      (url: string, options: { signal?: AbortSignal } = {}) => {
        requests.push({ url, signal: options.signal })
        return url.startsWith("/slow") ? new Promise(() => {}) : Promise.resolve({ url })
      },
      { raw: () => {} },
    )
    const slug = ref("a")
    let later: ReturnType<typeof useFetch> | undefined
    const Page = {
      setup() {
        const item = useFetch(() => `/slow/${slug.value}`)
        later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
        return () => h("p", `${item.status.value} ${later!.status.value}`)
      },
    }
    const app = memoryRenderer.createApp(Page)
    app.provide(AppKey, { asyncData, fetch } as unknown as AppContext)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    await nextTick()
    expect(serialize(container)).toBe("<body><p>pending idle</p></body>")
    slug.value = "b"
    await nextTick()
    await Promise.resolve()
    expect(requests.map((request) => `${request.url} ${request.signal?.aborted}`)).toEqual([
      "/slow/a true",
      "/slow/b false",
    ])
    expect(later!.execute).toBe(later!.refresh)
    await later!.execute()
    await nextTick()
    expect(serialize(container)).toBe("<body><p>pending success</p></body>")
    expect(requests).toHaveLength(3)
    app.unmount()
    // @ts-expect-error dedupe is "cancel" or "defer"
    const wrong = () => useFetch("/x", { dedupe: "later" })
    expect(typeof wrong).toBe("function")
  })
})

describe("useFetch refs nested in query and body", () => {
  async function run(options: (q: Ref<string>) => Record<string, unknown>, change?: (q: Ref<string>) => void) {
    const asyncData = createAsyncData({ ssr: true })
    const requests: Array<{ url: string; method?: string; body?: unknown }> = []
    const fetch = spyOn(globalThis, "fetch").mockImplementation((async (input: string, init?: RequestInit) => {
      requests.push({ url: String(input), method: init?.method, body: init?.body })
      return Response.json({ ok: true })
    }) as unknown as typeof globalThis.fetch)
    const q = ref("an")
    try {
      const Page = {
        setup: () => {
          useFetch("/api/search", options(q))
          return () => h("p", "x")
        },
      }
      const app = memoryRenderer.createApp(Page)
      app.provide(AppKey, { asyncData } as unknown as AppContext)
      app.mount({ tag: "body", children: [], parent: null })
      const settle = async () => {
        for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
        await nextTick()
      }
      await settle()
      change?.(q)
      await settle()
      app.unmount()
    } finally {
      fetch.mockRestore()
    }
    return { requests, keys: Object.keys(asyncData.dump()) }
  }

  test("a ref in query is unwrapped, keyed by its value and refetches when it changes", async () => {
    const { requests, keys } = await run(
      (q) => ({ query: { q } }),
      (q) => void (q.value = "b"),
    )
    expect(requests.map((request) => request.url)).toEqual(["/api/search?q=an", "/api/search?q=b"])
    expect(keys).toHaveLength(2)
    expect(keys.join()).not.toContain("__v_isRef")
  })

  test("a ref nested in objects and arrays of query is unwrapped and the user's object keeps its refs", async () => {
    const tags = ref("a")
    const query = { filter: { tags: [tags] } }
    const sent: unknown[] = []
    const fetch = Object.assign(
      (_url: string, options: { query?: unknown } = {}) => (sent.push(options.query), Promise.resolve({})),
      { raw: () => {} },
    )
    const Page = {
      setup: () => {
        useFetch("/api/search", { query })
        return () => h("p", "x")
      },
    }
    const app = memoryRenderer.createApp(Page)
    app.provide(AppKey, { asyncData: createAsyncData({ ssr: true }), fetch } as unknown as AppContext)
    app.mount({ tag: "body", children: [], parent: null })
    await nextTick()
    app.unmount()
    expect(sent).toEqual([{ filter: { tags: ["a"] } }])
    expect(query.filter.tags[0]).toBe(tags)
  })

  test("a Date and a FormData body are passed as they are", async () => {
    const date = new Date(0)
    const form = new FormData()
    form.set("a", "1")
    const seen: unknown[] = []
    for (const body of [date, form]) {
      const asyncData = createAsyncData({ ssr: true })
      const fetch = Object.assign(
        (_url: string, options: { body?: unknown } = {}) => (seen.push(options.body), Promise.resolve({})),
        { raw: () => {} },
      )
      const Page = {
        setup: () => {
          useFetch("/api/save", { method: "POST", body })
          return () => h("p", "x")
        },
      }
      const app = memoryRenderer.createApp(Page)
      app.provide(AppKey, { asyncData, fetch } as unknown as AppContext)
      app.mount({ tag: "body", children: [], parent: null })
      await nextTick()
      app.unmount()
    }
    expect(seen[0]).toBe(date)
    expect(seen[1]).toBe(form)
  })

  test("deepToValue copies plain objects and arrays, keeps the rest and calls no getter inside", () => {
    const getter = () => "x"
    const when = new Date(0)
    const input = { a: ref(1), list: [ref("b"), { c: ref(ref("d")) }], getter, when }
    const output = deepToValue(input) as typeof input
    expect(output).toEqual({ a: 1, list: ["b", { c: "d" }], getter, when } as never)
    expect(output.getter).toBe(getter)
    expect(output.when).toBe(when)
    expect(output).not.toBe(input)
    expect(isRef(input.a)).toBe(true)
    expect(deepToValue(() => ({ q: ref("z") }))).toEqual({ q: "z" })
  })
})

describe("useRuntimeConfig", () => {
  test("returns the public config and the app part", async () => {
    const Page = {
      setup: () => {
        const config = useRuntimeConfig()
        return () => h("p", `${config.public.site} ${config.app.baseURL} ${config.app.buildAssetsDir}`)
      },
    }
    const app = {
      config: { public: { site: "x" }, runtimeApp: { baseURL: "/base/", buildAssetsDir: "/_hamur/" } },
    } as never
    expect(await text((await render(context([{ id: "p", component: Page }], { app }))).body)).toBe(
      "<p>x /base/ /_hamur/</p>",
    )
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
  const probe = (refresh?: boolean) => ({
    setup() {
      action = useAction(add, { initial: "none", ...(refresh === undefined ? {} : { refresh }) })
      return () => h("p", `${action.state} ${action.pending} ${String(action.error)}`)
    },
  })

  test("useAction renders its initial state, not pending, with no error", async () => {
    expect(await text((await render(context([{ id: "p", component: probe() }]))).body)).toBe(
      "<p>none false undefined</p>",
    )
  })

  test("run calls the function with the input and an abort signal, then refreshes the route's data unless refresh is false", async () => {
    const calls: string[] = []
    const navigator = {
      get: () => ({ state: "idle" }) as NavigationState,
      subscribe: () => () => {},
      refresh: async () => void calls.push("refresh"),
    }
    sent.length = 0
    await render(context([{ id: "p", component: probe() }], { navigator } as Partial<RenderContext>))
    expect(await action.run("a")).toBe("added a")
    expect(sent).toEqual([["a", true]])
    expect(calls).toEqual(["refresh"])
    await render(context([{ id: "p", component: probe(false) }], { navigator } as Partial<RenderContext>))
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
    let captured!: UseActionResult<string, string>
    const using = (fn: Handler<string, string>, options: { refresh?: boolean }) =>
      render(
        context(
          [
            {
              id: "p",
              component: {
                setup() {
                  captured = useAction(fn, options)
                  return () => h("p")
                },
              },
            },
          ],
          { navigator } as Partial<RenderContext>,
        ),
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

  test("useFormStatus is idle inside a Form and outside one on the server, and the Form marks no data-pending", async () => {
    const Status = {
      setup() {
        const status = useFormStatus()
        return () => h("i", `${status.pending} ${status.data} ${status.action}`)
      },
    }
    const inside = await text(
      (await render(context([{ id: "p", component: () => h(Form, {}, () => h(Status)) }]))).body,
    )
    expect(inside).toContain("<i>false null null</i>")
    expect(inside).not.toContain("data-pending")
    expect(await text((await render(context([{ id: "p", component: Status }]))).body)).toBe("<i>false null null</i>")
  })
})

describe("useAction after a post without JavaScript", () => {
  const save = Object.assign(async (input: string) => `saved ${input}`, {
    id: "save",
    url: "/_hamur/fn/save",
    method: "POST" as const,
  }) as unknown as Handler<string, string>
  const probe = (instance?: string) => ({
    setup() {
      const action = useAction(save, instance === undefined ? {} : { instance })
      return () =>
        h(
          "p",
          JSON.stringify({
            state: action.state ?? null,
            failure: action.failure ? { status: action.failure.status, data: action.failure.data } : null,
            error: action.error?.message ?? null,
          }),
        )
    },
  })
  const body = async (handlerState: unknown, instance?: string) =>
    (
      await text((await render(context([{ id: "p", component: probe(instance) }], { payload: { handlerState } }))).body)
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
  const Signup = {
    setup() {
      const form = useForm(signup)
      return () =>
        h("form", [
          h("input", form.fields.email!.as("email")),
          h("i", `${form.pending} ${form.fields.email!.issues().length}`),
        ])
    },
  }
  const inputOf = (markup: string) =>
    Object.fromEntries(
      [...markup.match(/<input([^>]*)>/)![1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
    )

  test("after a failed post the field carries aria-invalid and the posted value", async () => {
    const markup = await text((await render(context([{ id: "signup", component: Signup }], { payload: failed }))).body)
    expect(inputOf(markup)).toEqual({ name: "email", type: "email", value: "kept", "aria-invalid": "true" })
    expect(markup).toContain("<i>false 1</i>")
  })

  test("a page with no result renders plain fields", async () => {
    const markup = await text((await render(context([{ id: "signup", component: Signup }]))).body)
    expect(inputOf(markup)).toEqual({ name: "email", type: "email" })
    expect(markup).toContain("<i>false 0</i>")
  })
})

describe("error", () => {
  test("useError reads the error of the tree on the server", async () => {
    const Page = {
      setup: () => {
        const error = useError()
        return () => h("p", error.value?.message ?? "none")
      },
    }
    const error = { toJSON: () => ({ status: 418, message: "teapot" }) } as never
    const result = await render(
      context([{ id: "error", component: Page }], { tree: { components: [{ id: "error", component: Page }], error } }),
    )
    expect(await text(result.body)).toBe("<p>teapot</p>")
  })

  test("useError in a layout that stays follows the tree on screen, never an error the store still holds", async () => {
    const Layout = {
      setup: () => {
        const error = useError()
        return () => h("div", [h("i", error.value?.message ?? "none"), h(Outlet)])
      },
    }
    const last = { status: 500, message: "last", url: "/" }
    const app = { error: { get: () => last, subscribe: () => () => {} } } as unknown as AppContext
    const layout = { id: "layout:default", component: Layout }
    const home = () => context([layout, { id: "index", component: () => h("b", "home") }], { app })
    const missing = () =>
      context(
        [
          layout,
          {
            id: ":not-found",
            caught: "not-found",
            component: () => h("b", "gone"),
            props: { error: { status: 404, message: "missing", url: "/" } },
          },
        ],
        { app },
      )
    const root = createRoot(missing())
    const vue = memoryRenderer.createApp(root.component)
    root.install(vue)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    vue.mount(container)
    expect(serialize(container)).toContain("<i>missing</i>")
    await root.update(home())
    expect(serialize(container)).toContain("<i>none</i>")
    await root.update(missing())
    expect(serialize(container)).toContain("<i>missing</i>")
  })

  const Throws = {
    setup: () => {
      throw new Error("boom")
    },
    render: () => h("p", "never"),
  }
  const ThrowsInRender = {
    render: () => {
      throw new Error("boom")
    },
  }
  const caught = (error: unknown) => h("i", `caught ${(error as Error).message}`)

  for (const [name, Child] of [
    ["setup", Throws],
    ["render", ThrowsInRender],
  ] as const) {
    test(`ErrorBoundary renders the fallback prop when a child throws in ${name}`, async () => {
      const Page = {
        setup: () => () =>
          h("main", [
            h(
              ErrorBoundary,
              { fallback: ({ error }: { error: unknown }) => caught(error) },
              { default: () => h(Child) },
            ),
            h("b", "after"),
          ]),
      }
      const html = await text((await render(context([{ id: "p", component: Page }]))).body)
      expect(html).toContain("<i>caught boom</i>")
      expect(html).toContain("<b>after</b>")
      expect(html).not.toContain("never")
    })

    test(`ErrorBoundary renders the fallback slot when a child throws in ${name}`, async () => {
      const Page = {
        setup: () => () =>
          h(ErrorBoundary, null, {
            default: () => [h("b", "before"), h(Child)],
            fallback: ({ error }: { error: unknown }) => caught(error),
          }),
      }
      const html = await text((await render(context([{ id: "p", component: Page }]))).body)
      expect(html).toContain("<i>caught boom</i>")
      expect(html).not.toContain("before")
      expect(html).not.toContain("never")
    })
  }

  test("ErrorBoundary records the failure in the app state, so the client hydrates it as failed", async () => {
    const state = createState()
    const Page = {
      setup: () => () =>
        h(ErrorBoundary, { fallback: ({ error }: { error: unknown }) => caught(error) }, { default: () => h(Throws) }),
    }
    await text((await render(context([{ id: "p", component: Page }], { app: { state } as never }))).body)
    expect(Object.values(state.dump())).toEqual([{ name: "Error", message: "boom" }])
  })

  test("ErrorBoundary with the app's maskError renders and records the masked error, and an app's HamurError as thrown", async () => {
    const state = createState()
    const maskError = (error: unknown) => (isHamurError(error) ? error : createError({ status: 500 }))
    const seen: unknown[] = []
    const show = ({ error }: { error: unknown }) => (seen.push(error), caught(error))
    const Teapot = {
      setup: () => {
        throw createError({ status: 418, message: "teapot" })
      },
      render: () => h("p", "never"),
    }
    const Page = {
      setup: () => () =>
        h("main", [
          h(ErrorBoundary, { fallback: show }, { default: () => h(Throws) }),
          h(ErrorBoundary, { fallback: show }, { default: () => h(Teapot) }),
        ]),
    }
    const html = await text(
      (await render(context([{ id: "p", component: Page }], { app: { state, maskError } as never }))).body,
    )
    expect(html).toContain("<i>caught Internal Server Error</i>")
    expect(html).toContain("<i>caught teapot</i>")
    expect(html).not.toContain("boom")
    expect(seen.every((error) => error instanceof Error)).toBe(true)
    expect(Object.values(state.dump())).toEqual([
      { name: "HamurError", message: "Internal Server Error" },
      { name: "HamurError", message: "teapot" },
    ])
  })

  test("ErrorBoundary catches a child whose async setup rejects", async () => {
    const Late = {
      async setup() {
        await Promise.resolve()
        throw new Error("boom")
      },
      render: () => h("p", "never"),
    }
    const Page = {
      setup: () => () =>
        h(ErrorBoundary, { fallback: ({ error }: { error: unknown }) => caught(error) }, { default: () => h(Late) }),
    }
    const html = await text((await render(context([{ id: "p", component: Page }]))).body)
    expect(html).toContain("<i>caught boom</i>")
    expect(html).not.toContain("never")
  })

  describe("a throw no ErrorBoundary catches rejects the render with the thrown value", () => {
    const teapot = createError({ status: 418, message: "teapot" })
    const missing = createError({ status: 404, message: "Nothing here" })
    const plain = new Error("x")
    const Page = () => h("h1", "Hello")
    const Layout = {
      setup:
        (_: unknown, { slots }: { slots: { default?: () => VNode[] } }) =>
        () =>
          h("main", slots.default?.()),
    }
    const cases: Array<[string, unknown, RenderContext["tree"]["components"]]> = [
      [
        "createError in a sync setup",
        teapot,
        [
          {
            id: "p",
            component: {
              setup: () => {
                throw teapot
              },
              render: () => h("p", "never"),
            },
          },
        ],
      ],
      [
        "createError 404 in a sync setup",
        missing,
        [
          {
            id: "p",
            component: {
              setup: () => {
                throw missing
              },
              render: () => h("p", "never"),
            },
          },
        ],
      ],
      [
        "an Error in a sync setup",
        plain,
        [
          {
            id: "p",
            component: {
              setup: () => {
                throw plain
              },
              render: () => h("p", "never"),
            },
          },
        ],
      ],
      [
        "createError after an await in an async setup",
        teapot,
        [
          {
            id: "p",
            component: {
              async setup() {
                await Promise.resolve()
                throw teapot
              },
              render: () => h("p", "never"),
            },
          },
        ],
      ],
      [
        "a nested child's setup",
        teapot,
        [
          {
            id: "p",
            component: {
              setup: () => () =>
                h("section", [
                  h("b", "page"),
                  h({
                    setup: () => {
                      throw teapot
                    },
                    render: () => h("p", "never"),
                  }),
                ]),
            },
          },
        ],
      ],
      [
        "a layout's setup",
        teapot,
        [
          {
            id: "layout",
            component: {
              setup: () => {
                throw teapot
              },
              render: () => h("div", "never"),
            },
          },
          { id: "p", component: Page },
        ],
      ],
      [
        "a render function under a layout",
        plain,
        [
          { id: "layout", component: Layout },
          {
            id: "p",
            component: {
              render: () => {
                throw plain
              },
            },
          },
        ],
      ],
    ]
    for (const [name, thrown, components] of cases) {
      test(name, async () => {
        const logged = spyOn(console, "error").mockImplementation(() => {})
        const warned = spyOn(console, "warn").mockImplementation(() => {})
        try {
          const failure = await render(context(components)).then(
            () => undefined,
            (error: unknown) => error,
          )
          expect(failure).toBe(thrown)
          expect(logged).not.toHaveBeenCalled()
          expect(warned.mock.calls.filter(([message]) => String(message).includes("Unhandled error"))).toEqual([])
        } finally {
          logged.mockRestore()
          warned.mockRestore()
        }
      })
    }

    test("the first throw wins and a later one is logged", async () => {
      const second = new Error("second")
      const Page = {
        setup: () => () =>
          h("div", [
            h({
              setup: () => {
                throw teapot
              },
              render: () => null,
            }),
            h({
              setup: () => {
                throw second
              },
              render: () => null,
            }),
          ]),
      }
      const logged = spyOn(console, "error").mockImplementation(() => {})
      try {
        await expect(render(context([{ id: "p", component: Page }]))).rejects.toBe(teapot)
        expect(logged.mock.calls).toEqual([[second]])
      } finally {
        logged.mockRestore()
      }
    })

    test("an ErrorBoundary around the page still renders its fallback", async () => {
      const Page = {
        setup: () => () =>
          h(
            ErrorBoundary,
            { fallback: ({ error }: { error: unknown }) => caught(error) },
            {
              default: () =>
                h({
                  setup: () => {
                    throw teapot
                  },
                  render: () => h("p", "never"),
                }),
            },
          ),
      }
      expect(await text((await render(context([{ id: "p", component: Page }]))).body)).toContain("<i>caught teapot</i>")
    })
  })

  test("ErrorBoundary renders its children when nothing throws", async () => {
    const Page = { setup: () => () => h(ErrorBoundary, { fallback: () => "failed" }, { default: () => h("b", "ok") }) }
    expect(await text((await render(context([{ id: "p", component: Page }]))).body)).toContain("<b>ok</b>")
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
  const shown = (input: { id: number }) => ({
    setup: () => {
      const { data } = useAsyncData(post, input)
      return () => h("p", data.value?.title)
    },
  })
  beforeEach(() => void (calls.length = 0))
  const settle = async () => {
    for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
  const mount = (page: object, asyncData: ReturnType<typeof createAsyncData>) => {
    const app = memoryRenderer.createApp(page)
    app.provide(AppKey, { asyncData } as unknown as AppContext)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    return { app, container }
  }

  test("two components with the same input make one call, and the payload key is asyncDataKey(fn, input)", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Layout = {
      setup: (_props: unknown, { slots }: SetupContext) => {
        const { data } = useAsyncData(post, { id: 1 })
        return () => h("main", [h("i", data.value?.title), ...(slots.default?.() ?? [])])
      },
    }
    const body = await text(
      (
        await render(
          context(
            [
              { id: "l", component: Layout },
              { id: "p", component: shown({ id: 1 }) },
            ],
            { app: { asyncData } as unknown as AppContext },
          ),
        )
      ).body,
    )
    expect(body).toBe("<main><i>post 1</i><p>post 1</p></main>")
    expect(calls).toEqual(['getPost {"id":1} true'])
    expect(Object.keys(asyncData.dump())).toEqual([asyncDataKey(post, { id: 1 })])
  })

  test("the entry hydrates from the payload with no second call", async () => {
    const asyncData = createAsyncData({
      initial: { [asyncDataKey(post, { id: 1 })]: { data: { title: "from payload" } } },
    })
    expect(
      await text(
        (
          await render(
            context([{ id: "p", component: shown({ id: 1 }) }], { app: { asyncData } as unknown as AppContext }),
          )
        ).body,
      ),
    ).toBe("<p>from payload</p>")
    expect(calls).toEqual([])
  })

  test("a ref, a getter and a reactive input are deep-read: a change fetches and keys anew, and the instance follows it", async () => {
    const asyncData = createAsyncData()
    const id = ref(1)
    const form = reactive({ id: 1 })
    const results: Array<UseAsyncDataResult<{ title: string }>> = []
    const Page = {
      setup() {
        results.push(
          useAsyncData(post, () => ({ id: id.value })),
          useAsyncData(post, form),
          useAsyncData(
            post,
            computed(() => ({ id: id.value })),
          ),
        )
        return () => h("p", results.map((result) => result.data.value?.title ?? "-").join(","))
      },
    }
    const { app, container } = mount(Page, asyncData)
    await settle()
    expect(serialize(container)).toBe("<body><p>post 1,post 1,post 1</p></body>")
    expect(calls).toEqual(['getPost {"id":1} true'])
    id.value = 2
    form.id = 3
    await settle()
    expect(serialize(container)).toBe("<body><p>post 2,post 3,post 2</p></body>")
    expect(calls.slice(1).sort()).toEqual(['getPost {"id":2} true', 'getPost {"id":3} true'])
    expect(asyncData.keys().sort()).toEqual([2, 3].map((n) => asyncDataKey(post, { id: n })).sort())
    app.unmount()
  })

  test("refreshing a handler by its prefix refreshes every input that is on screen", async () => {
    const asyncData = createAsyncData()
    const Page = {
      setup: () => {
        const a = useAsyncData(post, { id: 1 })
        const b = useAsyncData(post, { id: 2 })
        return () => h("p", `${a.data.value?.title},${b.data.value?.title}`)
      },
    }
    const { app, container } = mount(Page, asyncData)
    await settle()
    expect(calls).toHaveLength(2)
    const keys = asyncData.keys().filter((key) => key.startsWith(`$fn:${post.id}:`))
    await Promise.all(keys.map((key) => asyncData.refreshHook(key)?.()))
    expect(calls).toHaveLength(4)
    expect(serialize(container)).toBe("<body><p>post 1,post 2</p></body>")
    app.unmount()
  })

  test("await gives the values once the server has the data, lazy or not, and the error of a call that failed", async () => {
    const seen: unknown[] = []
    const late = async () => {
      await Bun.sleep(5)
      return "late"
    }
    const failing = async () => {
      await Bun.sleep(5)
      throw createError({ status: 502, message: "down" })
    }
    const Page = {
      async setup() {
        const fetched = useAsyncData("own", late)
        const others = [useLazyAsyncData("lazy", late), useAsyncData("failing", failing)] as const
        const { data } = await fetched
        seen.push(data.value, "then" in { ...fetched })
        const [lazy, failed] = await Promise.all(others)
        seen.push(lazy.data.value, failed.data.value, failed.error.value?.status)
        return () => h("p", data.value)
      },
    }
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    expect(await text((await render(context([{ id: "p", component: Page }], { app }))).body)).toBe("<p>late</p>")
    expect(seen).toEqual(["late", false, "late", undefined, 502])
  })

  test("in the browser await waits for the run on its way, and not for a lazy or an idle call", async () => {
    const { document } = globalThis
    globalThis.document = {} as Document
    const release = Promise.withResolvers<string>()
    const ended: string[] = []
    let waiting: PromiseLike<void> | undefined
    const Page = {
      setup() {
        const wait = (key: string, options: { lazy?: boolean; immediate?: boolean } = {}) =>
          useAsyncData(key, () => release.promise, options).then(
            ({ data, status }) => void ended.push(`${key} ${status.value} ${data.value}`),
          )
        waiting = wait("slow")
        void wait("lazy", { lazy: true })
        void wait("idle", { immediate: false })
        return () => h("p")
      },
    }
    const { app } = mount(Page, createAsyncData())
    try {
      await settle()
      expect(ended).toEqual(["lazy pending undefined", "idle idle undefined"])
      release.resolve("done")
      await waiting
      expect(ended.slice(2)).toEqual(["slow success done"])
    } finally {
      app.unmount()
      globalThis.document = document
    }
  })

  test("no input with options: the second argument is the input, never the options", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const Page = {
      setup: () => {
        const { data } = useAsyncData(list, undefined, { lazy: true })
        return () => h("p", data.value?.join(","))
      },
    }
    expect(
      await text(
        (await render(context([{ id: "p", component: Page }], { app: { asyncData } as unknown as AppContext }))).body,
      ),
    ).toBe("<p>a,b</p>")
    expect(calls).toEqual(["list undefined true"])
    expect(asyncData.isLazy(asyncDataKey(list))).toBe(true)
  })

  test("useLazyAsyncData and createUseAsyncData take the handler form, and useAsyncDataEntry reads it by (fn, input)", async () => {
    const asyncData = createAsyncData({ ssr: true })
    const useShort = createUseAsyncData({ default: () => ({ title: "wait" }) })
    const Page = {
      setup() {
        const lazy = useLazyAsyncData(post, { id: 1 })
        const short = useShort(post, { id: 2 })
        const entry = useAsyncDataEntry(post, { id: 1 })
        return () => h("p", `${lazy.data.value?.title} ${short.data.value?.title} ${entry.data.value?.title}`)
      },
    }
    const app = { asyncData } as unknown as AppContext
    await render(context([{ id: "p", component: Page }], { app }))
    expect(asyncData.isLazy(asyncDataKey(post, { id: 1 }))).toBe(true)
    expect(asyncData.isLazy(asyncDataKey(post, { id: 2 }))).toBe(false)
    expect(await text((await render(context([{ id: "p", component: Page }], { app }))).body)).toBe(
      "<p>post 1 post 2 post 1</p>",
    )
  })

  test("input and data are inferred from fn, and a wrong input is a type error", () => {
    const typed = () => {
      const { data } = useAsyncData(post, { id: 1 })
      const same: CookieEqual<typeof data.value, { title: string } | undefined> = true
      const withRef = useAsyncData(post, ref({ id: 1 }))
      const withGetter = useAsyncData(post, () => ({ id: 1 }))
      const none = useAsyncData(list)
      const lazy = useLazyAsyncData(post, { id: 1 })
      const wrong = () => {
        // @ts-expect-error id is a number
        useAsyncData(post, { id: "1" })
        // @ts-expect-error a ref of the wrong input
        useAsyncData(post, ref({ id: "1" }))
        // @ts-expect-error list takes no input
        useAsyncData(list, { lazy: true })
        // @ts-expect-error the handler returns { title }, not a number
        const title: number = useAsyncData(post, { id: 1 }).data.value?.title
        return title
      }
      return [same, withRef, withGetter, none, lazy, wrong]
    }
    expect(typeof typed).toBe("function")
  })
})

describe("useCookie", () => {
  test("reads the request cookie through the app's jar on the server", async () => {
    const Page = {
      setup: () => {
        const theme = useCookie("theme")
        return () => h("p", theme.value ?? "none")
      },
    }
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

test("useCookie outside a component on the server names what a route middleware uses", () => {
  expect(() => useCookie("session")).toThrow(
    'HAMUR_E4106 useCookie("session") of @hamur/adapter-vue needs a component on the server; in a route middleware use useCookie("session", { app: ctx.app }).get() of hamur/app',
  )
})

describe("useCookie with objects", () => {
  test("an object cookie and a default render on the server", async () => {
    const { app } = objectCookies()
    const Page = {
      setup: () => {
        const prefs = useCookie<{ theme: string }>("prefs")
        const missing = useCookie("missing", { default: () => ({ n: 0 }) })
        return () => h("p", `${prefs.value?.theme} ${missing.value.n}`)
      },
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe("<p>dark 0</p>")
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
    const Page = { setup: () => () => h(Link, { to: { name: "blog-slug", params: { slug: "x" } } }, () => "Post") }
    expect(hrefsOf(await text((await render(context([{ id: "p", component: Page }], {}))).body))).toEqual(["/blog/x"])
    expect(
      hrefsOf(await text((await render(context([{ id: "p", component: Page }], { baseURL: "/base/" }))).body)),
    ).toEqual(["/base/blog/x"])
    expect(
      await text(
        (
          await render(
            context([{ id: "p", component: Page }], {
              baseURL: "/base/",
              route: route({ name: "blog-slug", path: "/blog/x", params: { slug: "x" } }),
            }),
          )
        ).body,
      ),
    ).toContain('aria-current="page"')
  })

  test("Link puts app paths under baseURL and leaves absolute, ?- and #-only targets alone", async () => {
    const Page = {
      setup: () => () => [
        h(Link, { to: "/about" }, () => "About"),
        h(Link, { to: "/" }, () => "Home"),
        h(Link, { to: "https://example.com/x" }, () => "Ext"),
        h(Link, { to: "?page=2" }, () => "Query"),
        h(Link, { to: "#top" }, () => "Hash"),
      ],
    }
    expect(
      hrefsOf(await text((await render(context([{ id: "p", component: Page }], { baseURL: "/base/" }))).body)),
    ).toEqual(BASED_HREFS)
  })

  test("useRouter prefixes string targets with baseURL and passes named and absolute targets unchanged", async () => {
    const calls: unknown[][] = []
    const Page = {
      setup() {
        const router = useRouter()
        router.navigate("/about")
        router.replace("/", { scroll: false })
        router.prefetch("/blog?x=1")
        router.navigate({ name: "blog-slug", params: { slug: "x" } })
        router.navigate("https://example.com/" as string)
        router.prefetch("#top")
        return () => null
      },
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

describe("app:adapter", () => {
  const Page = {
    setup: () => {
      const value = inject("k")
      return () => h("p", String(value))
    },
  }
  const vuePlugin = { install: (vueApp: App) => void vueApp.provide("k", "v") }
  const appContext = (onAdapter: (vueApp: App) => void) => {
    const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
    app.hooks.hook("app:adapter", (instance) => onAdapter(instance as App))
    return app
  }
  const clientContext = (app: AppContext) =>
    ({
      ...context([{ id: "p", component: Page }], { app }),
      root: { querySelectorAll: () => [] },
    }) as unknown as ClientContext

  test("a plugin installed on the server's app instance provides to the page", async () => {
    let instance: App | undefined
    const app = appContext((vueApp) => void (instance = vueApp.use(vuePlugin)))
    const result = await render(context([{ id: "p", component: Page }], { app }))
    expect(await text(result.body)).toBe("<p>v</p>")
    expect(app.adapter).toBe(instance)
  })

  test("on hydrate the hook gets the App before it is mounted, and update does not call it again", async () => {
    let calls = 0
    let mounted: Promise<string> | undefined
    const app = appContext((vueApp) => {
      calls++
      vueApp.use(vuePlugin)
      vueApp.mount = (() => void (mounted = renderToString(vueApp))) as never
    })
    const ctx = clientContext(app)
    await hydrate(ctx)
    expect(await mounted).toBe("<p>v</p>")
    update(ctx)
    expect(calls).toBe(1)
  })

  test("after a page throws, the error page rendered with the same app context gets the plugin on its own App", async () => {
    const instances: App[] = []
    const app = appContext((vueApp) => void instances.push(vueApp.use(vuePlugin)))
    const Throws = {
      setup: () => () => {
        throw new Error("page failed")
      },
    }
    await expect(render(context([{ id: "p", component: Throws }], { app }))).rejects.toThrow("page failed")
    const ErrorPage = {
      setup: () => {
        const value = inject("k")
        return () => h("h1", `Error page ${String(value)}`)
      },
    }
    const result = await render(context([{ id: "error", component: ErrorPage }], { app }))
    expect(await text(result.body)).toBe("<h1>Error page v</h1>")
    expect(instances).toHaveLength(2)
    expect(app.adapter).toBe(instances[1])
  })

  test("a failing hook fails the server render and the client hydrate", async () => {
    const failing = () =>
      appContext(() => {
        throw new Error("hook failed")
      })
    await expect(render(context([{ id: "p", component: Page }], { app: failing() }))).rejects.toThrow("hook failed")
    await expect(hydrate(clientContext(failing()))).rejects.toThrow("hook failed")
  })
})

describe("useHead on the server", () => {
  const patched: string[] = []
  const headOf = async (Page: object) => {
    const head = createHead()
    const push = head.push.bind(head)
    head.push = (input, options) => {
      const entry = push(input, options)
      return { ...entry, patch: (next) => (patched.push("patch"), entry.patch(next)) }
    }
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    await render(context([{ id: "p", component: Page }], { app, head }))
    return head.render().head.join("")
  }

  test("a getter and useSeoMeta read the data an onServerPrefetch resolved", async () => {
    const Page = {
      setup() {
        const { data } = useAsyncData<{ t: string }>("head", async () => ({ t: "fetched" }))
        useHead(() => ({ title: `Title ${data.value?.t}` }))
        useSeoMeta(() => ({ description: `seo-${data.value?.t}` }))
        return () => h("p")
      },
    }
    const html = await headOf(Page)
    expect(html).toContain("<title>Title fetched</title>")
    expect(html).toContain('content="seo-fetched"')
  })

  test("a ref patched before the render ends gives its last value", async () => {
    const Page = {
      setup() {
        const title = ref({ title: "first" })
        useHead(title)
        onServerPrefetch(async () => void (title.value = { title: "last" }))
        return () => h("p")
      },
    }
    expect(await headOf(Page)).toContain("<title>last</title>")
  })

  test("useServerSeoMeta reads the settled data and writes a server tag; useHeadSafe drops what is not allowed", async () => {
    const Page = {
      setup() {
        const { data } = useAsyncData<{ t: string }>("server-head", async () => ({ t: "fetched" }))
        useServerSeoMeta(() => ({ ogTitle: `og-${data.value?.t}` }))
        useHeadSafe({
          script: [
            { type: "application/ld+json", innerHTML: "{}" },
            { type: "module" as "application/json", innerHTML: "alert(1)" },
          ],
        })
        return () => h("p")
      },
    }
    const html = await headOf(Page)
    expect(html).toContain('<meta property="og:title" content="og-fetched" data-hamur-head="s">')
    expect(html).toContain('<script type="application/ld+json" data-hamur-head>{}</script>')
    expect(html).not.toContain("alert(1)")
  })

  test("a plain object is pushed once and not patched", async () => {
    const Page = {
      setup: () => {
        useHead({ title: "once" })
        return () => h("p")
      },
    }
    patched.length = 0
    expect(await headOf(Page)).toContain("<title>once</title>")
    expect(patched).toEqual([])
  })
})

describe("useHead and useSeoMeta unwrap refs at any depth", () => {
  const input = (t: Ref<string>) => ({
    title: t,
    meta: [
      { name: "pm", content: computed(() => "c-" + t.value) },
      { name: "deep", content: () => "g-" + t.value },
    ],
    htmlAttrs: { lang: ref("en") },
  })
  const page = (t: Ref<string>, seo?: Ref<string>) => ({
    setup() {
      useHead(input(t))
      if (seo) useSeoMeta({ description: seo, ogTitle: () => "og-" + t.value })
      return () => h("p")
    },
  })

  test("the server render writes the values", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    await render(context([{ id: "p", component: page(ref("A"), ref("d")) }], { app, head }))
    const html = head.render().head.join("")
    expect(html).toContain("<title>A</title>")
    expect(html).toContain('content="c-A"')
    expect(html).toContain('content="g-A"')
    expect(html).toContain('content="d"')
    expect(html).toContain('content="og-A"')
    expect(html).not.toContain("[object")
    expect(head.render().htmlAttrs).toContain('lang="en"')
  })

  test("the client entry writes the values and a change patches title and meta", async () => {
    const head = createHead()
    head.apply = () => {}
    const t = ref("A")
    const seo = ref("d")
    const app = memoryRenderer.createApp(page(t, seo))
    app.provide(HeadKey, head)
    app.mount({ tag: "body", children: [], parent: null })
    await nextTick()
    expect(head.render().head.join("")).toContain("<title>A</title>")
    expect(head.render().head.join("")).toContain('content="c-A"')
    t.value = "B"
    seo.value = "e"
    await nextTick()
    const html = head.render().head.join("")
    expect(html).toContain("<title>B</title>")
    expect(html).toContain('content="c-B"')
    expect(html).toContain('content="g-B"')
    expect(html).toContain('content="og-B"')
    expect(html).toContain('content="e"')
    app.unmount()
  })

  test("a titleTemplate function is kept, not called as a getter", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    const Page = {
      setup: () => {
        useHead({ title: ref("T"), titleTemplate: (title) => `${title} · Site` })
        return () => h("p")
      },
    }
    await render(context([{ id: "p", component: Page }], { app, head }))
    expect(head.render().head.join("")).toContain("<title>T · Site</title>")
  })

  test("a script innerHTML function under a getter list or a getter entry is kept, not called on the server", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    const Page = {
      setup: () => {
        useHead({
          script: () => [{ id: "listed", innerHTML: () => void document.documentElement.classList.add("listed") }],
        })
        useHead({
          script: [() => ({ id: "entry", innerHTML: () => void document.documentElement.classList.add("entry") })],
        })
        return () => h("p")
      },
    }
    await render(context([{ id: "p", component: Page }], { app, head }))
    const html = head.render().head.join("")
    expect(html).toMatch(/<script[^>]* id="listed"[^>]*>\(.*classList\.add\("listed"\).*\)\(\)<\/script>/)
    expect(html).toMatch(/<script[^>]* id="entry"[^>]*>\(.*classList\.add\("entry"\).*\)\(\)<\/script>/)
  })
})

test("DefaultErrorPage is styled and links home with Link", async () => {
  const html = (
    await renderToString(
      createSSRApp(DefaultErrorPage, { error: { status: 404, message: "Not found", url: "/missing" } }),
    )
  ).replace(/<!--.*?-->/g, "")
  expect(html).toMatch(/<main[^>]*style="[^"]*system-ui[^"]*text-align:\s?center[^"]*"/)
  expect(html).toMatch(/<h1[^>]*style="[^"]*font-size:\s?4rem[^"]*"[^>]*>404<\/h1>/)
  expect(html).toMatch(
    /<a[^>]*href="\/"[^>]*data-hamur-prefetch="hover visible tap"[^>]*>Back home<\/a>|<a[^>]*data-hamur-prefetch="hover visible tap"[^>]*href="\/"[^>]*>Back home<\/a>/,
  )
})

test("showError is exported", () => {
  expect(typeof showError).toBe("function")
})

describe("useFetch key, pick, clear and watch", () => {
  type Post = { id: number; secret: string }

  async function mount(setup: () => unknown, change?: () => void) {
    const asyncData = createAsyncData()
    const requests: Array<[string, Record<string, unknown>]> = []
    const fetch = (async (url: string, options: Record<string, unknown>) => (
      requests.push([url, options]),
      { id: 1, secret: "s" }
    )) as unknown as AppContext["fetch"]
    const app = memoryRenderer.createApp({
      setup: () => {
        setup()
        return () => h("p", "x")
      },
    })
    app.provide(AppKey, { asyncData, fetch } as unknown as AppContext)
    app.mount({ tag: "body", children: [], parent: null })
    const settle = async () => {
      for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
      await nextTick()
    }
    await settle()
    change?.()
    await settle()
    return { asyncData, requests, settle, unmount: () => app.unmount() }
  }

  test("key is the store key and not a request option, pick narrows the stored data, clear resets the entry", async () => {
    let result!: UseAsyncDataResult<{ id: number }>
    const { asyncData, requests, unmount } = await mount(() => {
      result = useFetch<Post, Post, "id">("/api/x", { key: "k", pick: ["id"] })
      const id: number | undefined = result.data.value?.id
      // @ts-expect-error secret is not picked
      void result.data.value?.secret
      void id
    })
    expect(asyncData.dump()).toEqual({ k: { data: { id: 1 } } })
    expect(result.data.value).toEqual({ id: 1 })
    expect(requests).toHaveLength(1)
    expect(requests[0]![0]).toBe("/api/x")
    expect(Object.keys(requests[0]![1]).sort()).toEqual(["signal"])
    result.clear()
    await nextTick()
    expect(asyncData.get("k")).toMatchObject({ status: "idle", data: undefined })
    expect(result.status.value).toBe("idle")
    unmount()
  })

  test("a ref query re-fetches on change by default, not with watch: false, and refresh() reads the current value", async () => {
    const page = ref(1)
    const watched = await mount(
      () => useFetch("/api/list", { query: () => ({ page: page.value }) }),
      () => void (page.value = 2),
    )
    expect(watched.requests.map(([, options]) => options.query)).toEqual([{ page: 1 }, { page: 2 }])
    watched.unmount()

    const still = ref(1)
    let result!: ReturnType<typeof useFetch>
    const fixed = await mount(
      () => (result = useFetch("/api/list", { query: () => ({ page: still.value }), watch: false })),
      () => void (still.value = 2),
    )
    expect(fixed.requests.map(([, options]) => options.query)).toEqual([{ page: 1 }])
    await result.refresh()
    expect(fixed.requests.map(([, options]) => options.query)).toEqual([{ page: 1 }, { page: 2 }])
    expect(Object.keys(fixed.asyncData.dump())).toEqual(['$fetch:GET:/api/list:{"query":{"page":1}}'])
    fixed.unmount()
  })

  test("with a key, a ref query still re-fetches by default and watch: false stops it", async () => {
    const page = ref(1)
    const keyed = await mount(
      () => useFetch("/api/list", { key: "list", query: () => ({ page: page.value }) }),
      () => void (page.value = 2),
    )
    expect(keyed.requests.map(([, options]) => options.query)).toEqual([{ page: 1 }, { page: 2 }])
    expect(Object.keys(keyed.asyncData.dump())).toEqual(["list"])
    keyed.unmount()

    const still = ref(1)
    const fixed = await mount(
      () => useFetch("/api/list", { key: "list", query: () => ({ page: still.value }), watch: false }),
      () => void (still.value = 2),
    )
    expect(fixed.requests).toHaveLength(1)
    fixed.unmount()
  })

  test("with a key, a Blob body is no key error, the same Blob is no change and another one fetches again", async () => {
    const [first, second] = [new Blob(["a"]), new Blob(["b"])]
    const tick = ref(0)
    const same = await mount(
      () => useFetch("/api/upload", { key: "upload", method: "POST", body: () => (tick.value, first) }),
      () => void tick.value++,
    )
    expect(same.requests).toHaveLength(1)
    same.unmount()

    const body = ref(first)
    const other = await mount(
      () => useFetch("/api/upload", { key: "upload", method: "POST", body }),
      () => void (body.value = second),
    )
    expect(other.requests).toHaveLength(2)
    expect(other.requests[1]![1].body).toBe(second)
    other.unmount()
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
      render(context([{ id: "p", component: { setup: () => () => h(Navigate, { to: "/b" }) } }])),
    ).rejects.toMatchObject({ to: "/b", status: 302 })
  })

  test("throws a redirect with redirectCode where nothing navigates", () => {
    try {
      navigateTo("/login", { redirectCode: 301 })
      throw new Error("did not throw")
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
    const Page = {
      setup: () => () =>
        h(
          "p",
          `${useRequestURL().host}|${useRequestHeader("accept-language")}|${Object.keys(useRequestHeaders(["cookie", "x-none"])).join(",")}|${useRequestEvent() === app.event}|${useRequestFetch() === app.fetch}`,
        ),
    }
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
    const Page = {
      setup: () => {
        setResponseStatus(404, "Gone")
        const header = useResponseHeader("x-a")
        header.value = "1"
        return () =>
          h("p", [
            "own markup",
            h(HttpHeader, { name: "x-b", value: "2" }),
            h(HttpStatusCode, { code: 410, text: "Gone Away" }),
          ])
      },
    }
    expect((await render(context([{ id: "p", component: Page }], { app }))).body).toBe(
      "<p>own markup<!----><!----></p>",
    )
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
    const Page = {
      setup: () => {
        setResponseStatus(404)
        const header = useResponseHeader("x-a")
        header.value = "1"
        return () => h("p", String(header.value))
      },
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
    const B = {
      setup: () => {
        const entry = useAsyncDataEntry<number[]>("todos")
        write = (next) => void (entry.data.value = next)
        const missing = useAsyncDataEntry("none")
        return () => h("p", `${JSON.stringify(entry.data.value)}|${String(missing.data.value)}`)
      },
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
    const Page = {
      setup: () => {
        const count = useState("count", () => 0)
        count.value = 5
        clearState("count")
        return () => h("p", "x")
      },
    }
    await render(context([{ id: "p", component: Page }], { app }))
    expect(state.get("count")).toBe(0)
  })

  test("callOnce runs a key once however often it is called in a render", async () => {
    const { app } = setup()
    const calls: string[] = []
    const Page = {
      setup: () => {
        void callOnce("k", () => void calls.push("a"))
        void callOnce("k", () => void calls.push("b"))
        return () => h("p", "x")
      },
    }
    await render(context([{ id: "p", component: Page }], { app }))
    await Promise.resolve()
    expect(calls).toEqual(["a"])
  })
})

test("useRouter().resolve() of a named route gives its href", async () => {
  let href: string | undefined
  const Probe = {
    setup() {
      href = useRouter().resolve({ name: "users-id", params: { id: 1 } } as never).href
      return () => null
    },
  }
  await render(context([{ id: "p", component: Probe }]))
  expect(href).toBe("/users/1")
})

describe("createUseFetch, lazy variants, pending and deep", () => {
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
  const show = async (app: AppContext, component: { setup: () => () => unknown }) =>
    String((await render(context([{ id: "p", component }], { app }))).body)

  test("useApi('/todos') hits /api/todos with x-k, a call's header and baseURL win, and the key is the core fetchKey", async () => {
    const { app, asyncData, seen } = setup()
    const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
    const Page = {
      setup: () => {
        const todos = useApi<{ path: string }>("/todos")
        const other = useApi<{ path: string }>("/other", { baseURL: "/v2", headers: { "x-k": "2" } })
        return () => h("p", `${todos.data.value?.path}|${other.data.value?.path}`)
      },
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

  test("a ref in the defaults' and the call's query merges by key and keeps tracking", async () => {
    const { app } = setup()
    const page = ref(1)
    const used: unknown[] = []
    const client = Object.assign(
      async (url: string, options: Record<string, unknown>) => (used.push(options.query), { path: url }),
      { raw: () => {} },
    ) as never
    const useApi = createUseFetch({ query: { fixed: "f" } }, { $fetch: client })
    const Page = {
      setup: () => {
        useApi<{ path: string }>("/q", { query: { page } })
        return () => h("p", "x")
      },
    }
    await show(app, Page)
    expect(used).toEqual([{ fixed: "f", page: 1 }])
  })

  test("createUseFetch takes the $fetch of its second argument, and a function default gets the call's options", async () => {
    const { app, seen } = setup()
    const own: unknown[] = []
    const client = Object.assign(
      async (url: string, options: Record<string, unknown>) => (own.push([url, options.baseURL]), { path: url }),
      { raw: () => {} },
    ) as never
    const useOwn = createUseFetch((options) => ({ ...options, baseURL: "/fn" }), { $fetch: client })
    const Page = {
      setup: () => {
        const result = useOwn<{ path: string }>("/x")
        return () => h("p", String(result.data.value?.path))
      },
    }
    expect(await show(app, Page)).toBe("<p>/x</p>")
    expect(own).toEqual([["/x", "/fn"]])
    expect(seen).toEqual([])
  })

  test("createUseAsyncData puts its defaults under the call's options", async () => {
    const { app } = setup()
    const useDoubled = createUseAsyncData({ transform: (n: number) => n * 2 })
    const Page = {
      setup: () => {
        const a = useDoubled<number>("a", async () => 21)
        const b = useDoubled<number>("b", async () => 21, { transform: (n: number) => n + 1 })
        return () => h("p", `${a.data.value}|${b.data.value}`)
      },
    }
    expect(await show(app, Page)).toBe("<p>42|22</p>")
  })

  test("useLazyFetch and useLazyAsyncData are the call with lazy: true; the server waits as for lazy, and pending is false once settled", async () => {
    const { app, asyncData } = setup()
    const Page = {
      setup: () => {
        const fetched = useLazyFetch<{ path: string }>("/api/a")
        const computed = useLazyAsyncData<number>("lazy-k", async () => 7)
        return () =>
          h(
            "p",
            `${fetched.data.value?.path}|${fetched.status.value}|${fetched.pending.value}|${computed.data.value}|${computed.pending.value}`,
          )
      },
    }
    expect(await show(app, Page)).toBe("<p>/api/a|success|false|7|false</p>")
    expect(asyncData.isLazy(fetchKey("/api/a"))).toBe(true)
    expect(asyncData.isLazy("lazy-k")).toBe(true)
  })

  test("pending is true for an idle entry with no data only under app.asyncData.pendingWhenIdle, and false after an error", async () => {
    const Page = {
      setup: () => {
        const idle = useAsyncData<number>("idle-k", async () => 1, { immediate: false })
        const failed = useAsyncData<number>("failed-k", async () => {
          throw new Error("no")
        })
        return () => h("p", `${idle.status.value}:${idle.pending.value}|${failed.status.value}:${failed.pending.value}`)
      },
    }
    expect(await show(setup().app, Page)).toBe("<p>idle:false|error:false</p>")
    expect(await show(setup({ pendingWhenIdle: true }).app, Page)).toBe("<p>idle:true|error:false</p>")
  })

  test("data is shallow unless deep: true, which makes an object result deeply reactive", async () => {
    const { app } = setup()
    const results: Record<string, unknown> = {}
    const Page = {
      setup: () => {
        const shallow = useAsyncData<{ n: { v: number } }>("shallow", async () => ({ n: { v: 1 } }))
        const deep = useAsyncData<{ n: { v: number } }>("deep", async () => ({ n: { v: 1 } }), { deep: true })
        return () => {
          results.shallow = isReactive(shallow.data.value)
          results.deep = isReactive(deep.data.value) && isReactive(deep.data.value!.n)
          return h("p", "x")
        }
      },
    }
    await show(app, Page)
    expect(results).toEqual({ shallow: false, deep: true })
  })
})

describe("useMatches", () => {
  const matched = [
    { name: "parent", path: "/p", meta: {} },
    { name: "child", path: "/p/:id", meta: {} },
  ]
  const reads = { parent: { title: "Parent" }, child: { title: "Child" }, other: { title: "Other" } }
  const show = async (component: object, overrides: Partial<RenderContext> = {}) =>
    String((await render(context([{ id: "layout:default", component }], overrides))).body)
  const layout = {
    setup: () => {
      const matches = useMatches()
      return () => {
        const titles = matches.value.map((entry) => entry.data?.title).join(",")
        const params = matches.value
          .map((entry) =>
            Object.entries(entry.params)
              .map(([name, value]) => `${name}=${value}`)
              .join("&"),
          )
          .join(";")
        return h("p", `${titles}|${params}`)
      }
    },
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
  const at = (url: string) => route({ path: url, matched, params: { slug: url.split("/")[2] ?? "" } })
  const seen = (label: string) => {
    const segment = useLayoutSegment()
    const segments = useLayoutSegments()
    return () => h("i", `${label}=${segment.value}:${segments.value.join("/")}`)
  }
  const level = (label: string, below = true) => ({
    setup: () => {
      const view = seen(label)
      return () => h("div", [view(), below ? h(Outlet) : null])
    },
  })
  const entries = () => [
    { id: "layout:default", component: level("layout") },
    { id: "blog", component: level("blog") },
    { id: "blog-slug", component: level("post", false) },
  ]
  const show = async (components: RenderContext["tree"]["components"], url = "/blog/hello") =>
    String((await render(context(components, { route: at(url) }))).body)

  test("each level sees the segments below it", async () => {
    const body = await show(entries())
    expect(body).toContain("<i>layout=blog:blog/hello</i>")
    expect(body).toContain("<i>blog=hello:hello</i>")
    expect(body).toContain("<i>post=null:</i>")
  })

  test("the segments follow a navigation", async () => {
    const root = createRoot(context(entries(), { route: at("/blog/hello") }))
    const app = memoryRenderer.createApp(root.component)
    root.install(app)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    expect(serialize(container)).toContain("<i>layout=blog:blog/hello</i>")
    root.update(context(entries(), { route: at("/blog/other") }))
    await nextTick()
    expect(serialize(container)).toContain("<i>layout=blog:blog/other</i>")
    expect(serialize(container)).toContain("<i>blog=other:other</i>")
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
    const Slotted = {
      setup: () => {
        const views = ["team", "modal", "fallback", "nope"].map((slot) => {
          const segment = useLayoutSegment(slot)
          const segments = useLayoutSegments(slot)
          return () => h("i", `${slot}=${segment.value}:${segments.value.join("/")}`)
        })
        return () =>
          h(
            "div",
            views.map((view) => view()),
          )
      },
    }
    const body = await show([{ id: "blog", component: Slotted, outlets: slots }], "/blog/other")
    expect(body).toContain("<i>team=hello:hello</i>")
    expect(body).toContain("<i>modal=photo:photo/7</i>")
    expect(body).toContain("<i>fallback=null:</i>")
    expect(body).toContain("<i>nope=null:</i>")
  })

  test("the context of the nearest Outlet reaches the entries below it", async () => {
    const Leaf = {
      setup: () => {
        const value = useOutletContext<{ user: string }>()
        return () => h("b", value.value.user)
      },
    }
    const Bottom = {
      setup: () => {
        const value = useOutletContext<string>()
        return () => h("u", value.value)
      },
    }
    const Top = { setup: () => () => h("div", [h(Outlet, { context: { user: "ada" } })]) }
    const Mid = { setup: () => () => h("div", [h(Leaf), h(Outlet, { context: "inner" })]) }
    const body = await show([
      { id: "layout:default", component: Top },
      { id: "blog", component: Mid },
      { id: "blog-slug", component: Bottom },
    ])
    expect(body.replace(/<!--.*?-->/g, "")).toBe("<div><div><b>ada</b><u>inner</u></div></div>")
  })
})

describe("useMarkdownPage", () => {
  const markdownPage = {
    frontmatter: { title: "Intro" },
    headings: [{ depth: 2, id: "first", text: "First" }],
    toc: [{ id: "first", text: "First", depth: 2, children: [] }],
  }
  const Layout = {
    setup(_props: object, { slots }: { slots: { default?: () => VNode[] } }) {
      const page = useMarkdownPage()
      return () =>
        h("div", [page.value?.toc.map((link) => link.text).join("|") ?? "none", ...(slots.default?.() ?? [])])
    },
  }
  const Page = {
    setup() {
      const page = useMarkdownPage()
      return () => h("p", String(page.value?.frontmatter.title ?? "none"))
    },
  }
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
    const Page = {
      setup: () => {
        const current = useRoute()
        return () => h("p", `${current.status}|${current.renderMode}|${current.error?.status ?? "none"}`)
      },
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

describe("createUseFetch and a reactive query", () => {
  const run = async (defaults: Record<string, unknown>) => {
    const seen: unknown[] = []
    const client = Object.assign(async (_url: string, options: { query?: unknown }) => (seen.push(options.query), {}), {
      raw: () => {},
    }) as never
    const useApi = createUseFetch(defaults, { $fetch: client })
    const query = reactive({ page: 1 })
    const Page = { setup: () => (useApi("/todos", { query }), () => h("p", "x")) }
    const app = memoryRenderer.createApp(Page)
    app.provide(
      AppKey,
      makeApp({ state: makeState(), asyncData: makeAsyncData(), config: { public: {} }, head: makeHead() }),
    )
    app.mount({ tag: "body", children: [], parent: null })
    await nextTick()
    await Bun.sleep(5)
    query.page = 2
    await nextTick()
    await Bun.sleep(5)
    return seen
  }

  test("changing a reactive() query given to a created useFetch refetches, with and without a default query", async () => {
    expect(await run({ baseURL: "/api" })).toEqual([{ page: 1 }, { page: 2 }])
    expect(await run({ query: { fixed: "f" } })).toEqual([
      { fixed: "f", page: 1 },
      { fixed: "f", page: 2 },
    ])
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
  const Page = (run?: boolean) => ({
    setup() {
      const form = useForm(hang)
      const action = useAction(hang, { instance: 7 })
      if (run) void action.run({ email: "a" })
      const shown = useOptimistic(["row"], (current, pending) => [...current, ...pending.map(() => "saving")])
      return () =>
        h("form", [
          h("input", form.fields.email.as("email")),
          h("i", `${form.pending} ${form.for(7).pending} ${form.fields.email.issues().length} ${shown.value.length}`),
        ])
    },
  })
  const page = async (overrides: object, run?: boolean) =>
    text((await render(context([{ id: "p", component: Page(run) }], overrides as Partial<RenderContext>))).body)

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

describe("head components", () => {
  test("each component pushes one entry for its lifetime and renders nothing; one in a branch that is off adds no tag", async () => {
    const head = createHead()
    const app = { asyncData: createAsyncData({ ssr: true }) } as unknown as AppContext
    const Page = {
      props: ["show"],
      setup: (props: { show?: boolean }) => () => [
        h(HeadTitle, { title: "About", template: "%s | Site" }),
        h(HeadMeta, { name: "description", content: "x" }),
        h(HeadLink, { rel: "canonical", href: "https://example.com/about" }),
        h(HeadScript, { type: "application/ld+json", innerHTML: "{}" }),
        h(HeadStyle, { innerHTML: "p{color:red}" }),
        h(HtmlAttrs, { lang: "en" }),
        h(BodyAttrs, { class: "dark" }),
        props.show ? h(HeadMeta, { name: "robots", content: "noindex" }) : null,
        h("p", "page"),
      ],
    }
    await render(context([{ id: "p", component: Page }], { app, head }))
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
    await render(context([{ id: "p", component: Page, props: { show: true } }], { app, head: head2 }))
    expect(head2.render().head.join("")).toContain('<meta name="robots" content="noindex" data-hamur-head>')
  })
})

describe("route boundaries", () => {
  const Layout = {
    setup:
      (_: unknown, { slots }: SetupContext) =>
      () =>
        h("div", [h("nav", "nav"), slots.default?.()]),
  }
  const Broken = {
    setup: () => {
      throw createError({ status: 500, message: "page broke" })
    },
    render: () => h("p", "never"),
  }
  const BrokenInRender = {
    render: () => {
      throw createError({ status: 500, message: "page broke" })
    },
  }
  const Boundary = {
    props: ["error", "clearError"],
    setup(props: { error: { message: string; status: number }; clearError: unknown }) {
      const seen = useError()
      return () =>
        h(
          "section",
          `boundary ${props.error.status} ${props.error.message} ${seen.value?.message} ${typeof props.clearError}`,
        )
    },
  }
  const tree = (page: unknown) =>
    [
      { id: "dash", component: Layout, boundary: { error: Boundary } },
      { id: "dash-broken", component: page, boundary: { error: Boundary } },
    ] as RenderContext["tree"]["components"]
  for (const [name, Page] of [
    ["setup", Broken],
    ["render", BrokenInRender],
  ] as const) {
    test(`a page that throws in ${name} renders the boundary inside the layout, with the error's status and payload.boundary`, async () => {
      const { event, app } = responseApp()
      const payload: Record<string, unknown> = {}
      const result = await render(context(tree(Page), { app, payload, route: route({ name: "dash-broken" }) }))
      expect(await text(result.body)).toBe(
        "<!--[--><div><nav>nav</nav><!--[--><section>boundary 500 page broke page broke function</section><!--]--></div><!--]-->",
      )
      expect(event.response.status).toBe(500)
      expect(payload.status).toBe(500)
      expect((payload.boundary as { id: string }).id).toBe("dash-broken:error")
    })
  }

  test("a throw with fatal: true is not caught", async () => {
    const Fatal = {
      render: () => {
        throw createError({ status: 500, fatal: true })
      },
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
    const entries = tree({ setup: () => () => h(Navigate, { to: "/b" }) })
    await expect(render(context(entries, { app }))).rejects.toMatchObject({ to: "/b", status: 302 })
    expect(masked).toEqual([])
    expect(event.response.status).toBe(200)
  })

  test("a cookie the page set before it rendered Navigate stays on the response", async () => {
    const event = { response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() } }
    const Page = {
      setup: () => {
        event.response.headers.append("set-cookie", "c565=1; Path=/")
        return () => h(Navigate, { to: "/b" })
      },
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
    expect(await text(result.body)).toBe(
      "<div><nav>nav</nav><!--[--><section>boundary 500 from load from load function</section><!--]--></div>",
    )
  })

  test("an error the boundary itself throws reaches no boundary above it", async () => {
    const Throwing = {
      render: () => {
        throw new Error("boundary broke")
      },
    }
    const entries = tree(Broken)
    entries[1] = { ...entries[1]!, boundary: { error: Throwing } }
    await expect(render(context(entries))).rejects.toThrow("boundary broke")
  })

  test("a page that throws a 404 renders the not-found component, not the route boundary, with payload.boundary <route>:not-found", async () => {
    const Missing = {
      setup: () => {
        throw createError({ status: 404, message: "no item" })
      },
      render: () => h("p", "never"),
    }
    const { event, app } = responseApp()
    const payload: Record<string, unknown> = {}
    const entries = [
      { id: "dash", component: Layout },
      { id: "dash-broken", component: Missing, boundary: { error: Broken, notFound: Boundary } },
    ] as RenderContext["tree"]["components"]
    const result = await render(context(entries, { app, payload, route: route({ name: "dash-broken" }) }))
    expect(await text(result.body)).toBe(
      "<div><nav>nav</nav><!--[--><section>boundary 404 no item no item function</section><!--]--></div>",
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
    expect(await text(outlet.body)).toBe(
      "<div><nav>nav</nav><!--[--><section>boundary 404 Not Found Not Found function</section><!--]--></div>",
    )
    const root = await render(
      context([{ id: ":not-found", caught: "not-found", component: Boundary, props: { error, clearError: () => {} } }]),
    )
    expect(await text(root.body)).toContain("<section>boundary 404 Not Found Not Found function</section>")
  })
})

describe("Link relative and useResolvedPath", () => {
  const markup = async () => {
    const route_ = route({
      path: "/users/5/",
      params: { id: "5" },
      matched: [{ name: "users-id", path: "/users/:id", meta: {} }],
    })
    const page = {
      setup() {
        const resolved = useResolvedPath("./edit", { relative: "route" })
        return () =>
          h("div", null, [
            h(Link, { to: "..", relative: "route" }, () => "up"),
            h(Link, { to: "./edit", relative: "route" }, () => "edit"),
            h(Link, { to: "./edit" }, () => "plain"),
            h("p", null, resolved.value),
          ])
      },
    }
    return text((await render(context([{ id: "p", component: page }], { route: route_ }))).body)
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
  const Group = {
    setup: () => () =>
      h("div", [
        h(Time, {
          datetime,
          locale: "en-US",
          timeZone: "Asia/Tokyo",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }),
        h(Time, { datetime }),
        h(Time, { datetime: new Date(datetime), locale: "en", relative: true }),
      ]),
  }
  const Extra = { setup: () => () => h(Time, { datetime, locale: "en-US", year: "numeric", class: "note" }) }
  const show = async (Page: object, app: AppContext) =>
    text((await render(context([{ id: "p", component: Page }], { app }))).body)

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
  const show = async (Page: object) =>
    text((await render(context([{ id: "p", component: Page }], { app: serverApp() }))).body)

  test("the server renders the bar with no style attribute", async () => {
    const html = await show({ setup: () => () => h(LoadingIndicator, { color: "red", height: 5 }) })
    expect(html).toMatch(/^<div[^>]*data-hamur-loading-indicator[^>]*><\/div>$/)
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain("style")
  })

  test("useLoadingIndicator() gives refs and the four methods", async () => {
    const Probe = {
      setup() {
        const indicator = useLoadingIndicator()
        return () =>
          h(
            "p",
            `${Object.keys(indicator).sort().join(",")}|${indicator.progress.value}|${indicator.isLoading.value}|${indicator.error.value}|${typeof indicator.start}`,
          )
      },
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
  const show = async (app: ReturnType<typeof makeApp>, Page: object) =>
    text((await render(context([{ id: "p", component: Page }], { app }))).body)

  test("the server renders the route announcer as the one region, with no style attribute", async () => {
    const html = await show(appWith(undefined, true), { setup: () => () => h(RouteAnnouncer) })
    expect(html.match(/<div/g)).toHaveLength(1)
    for (const part of ['id="__hamur_announcer"', 'aria-live="polite"', 'aria-atomic="true"', 'role="status"'])
      expect(html).toContain(part)
    expect(html).not.toContain("style")
    expect(html).toMatch(/><\/div>$/)
  })

  test("politeness assertive in the config gives aria-live assertive and role alert, and the prop pins it", async () => {
    const html = await show(appWith({ politeness: "assertive" }, true), { setup: () => () => h(RouteAnnouncer) })
    expect(html).toContain('aria-live="assertive"')
    expect(html).toContain('role="alert"')
    const off = await show(appWith(undefined, true), { setup: () => () => h(RouteAnnouncer, { politeness: "off" }) })
    expect(off).toContain('aria-live="off"')
    expect(off).not.toContain("role=")
  })

  test("useRouteAnnouncer().polite() is the next announcement", async () => {
    const app = appWith()
    let announcer!: ReturnType<typeof useRouteAnnouncer>
    const Page = {
      setup() {
        announcer = useRouteAnnouncer()
        return () => h(RouteAnnouncer)
      },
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
    const Page = {
      setup() {
        announcer = useAnnouncer()
        return () => h(Announcer)
      },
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
    const Page = {
      setup() {
        announcer = useAnnouncer({ politeness: "assertive" })
        return () => h(Announcer)
      },
    }
    await show(app, Page)
    announcer.set("Failed")
    await Bun.sleep(70)
    expect(await show(app, Page)).toMatch(/aria-live="assertive"[^>]*role="alert">Failed<\/div>/)
    expect(await show(appWith(undefined, true), Page)).toMatch(/role="status"><\/div><div[^>]*role="alert"><\/div>/)
  })
})

import { transitionName } from "./index.ts"

const HERO_STYLE = /style="[^"]*view-transition-name:\s*hero;?[^"]*"/

describe("transitionName", () => {
  test("the server HTML of an element using it carries view-transition-name", async () => {
    const body = await text(
      (await render(context([{ id: "p", component: { setup: () => () => h("div", transitionName("hero"), "x") } }])))
        .body,
    )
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

  test("renders a component with its props as an app of its own, its ids under the island's uid", async () => {
    const Counter = {
      props: { start: { type: Number, required: true } },
      setup(props: { start: number }) {
        const id = useId()
        return () => h("button", { type: "button", id }, `count ${props.start}`)
      },
    }
    const { html } = await renderComponent(Counter, { start: 2 }, islandContext())
    expect(html).toContain("count 2")
    expect(html).toMatch(/id="i0-/)
  })

  test("async island setup keeps its injections, slot, attributes and prefetched state in a fresh app", async () => {
    const ctx = { ...islandContext(), slots: { default: "<b>child</b>" } }
    const apps: App[] = []
    const calls: string[] = []
    ctx.app.hooks.hook("app:adapter", (instance) => {
      const app = instance as App
      apps.push(app)
      app.use({
        install(app) {
          app.provide("label", "from plugin")
          app.mixin({
            created() {
              if (this.$options.name === "Counter") calls.push("created")
            },
          })
        },
      })
    })
    const Counter = defineComponent({
      name: "Counter",
      async setup(_, { slots }) {
        const label = inject("label")
        const id = useId()
        const route = useRoute()
        let count = 0
        onServerPrefetch(async () => {
          await Promise.resolve()
          calls.push("prefetch")
          count++
        })
        await Promise.resolve()
        return () => h("button", { id, class: "local" }, [label + route.path + count, slots.default?.()])
      },
    })
    for (let i = 0; i < 2; i++) {
      const { html } = await renderComponent(Counter, { class: "extra", style: { color: "red" } }, ctx)
      expect(html).toContain('id="i0-0"')
      expect(html).toContain('class="local extra"')
      expect(html).toContain('style="color:red;"')
      expect(html).toContain("from plugin/post1")
      expect(html).toContain('uid="si0"><b>child</b>')
    }
    expect(calls).toEqual(["created", "prefetch", "created", "prefetch"])
    expect(apps).toHaveLength(2)
    expect(apps[0]!.config).not.toBe(apps[1]!.config)
  })

  test("an island waits for async setup and keeps its id and state across prop updates", async () => {
    const { createIslandRoot } = await import("./island-root.ts")
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    let setups = 0
    const Counter = defineComponent({
      props: { label: String },
      async setup(props) {
        const id = useId()
        const instance = ++setups
        await gate
        return () => h("button", [id, " ", props.label, " ", instance])
      },
    })
    const ctx = islandContext()
    const root = createIslandRoot(Counter, { label: "first" }, ctx)
    const app = memoryRenderer.createApp(root.component)
    app.config.idPrefix = ctx.idPrefix
    root.install(app)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    const updated = root.setProps({ label: "second" })
    await nextTick()
    expect(serialize(container)).toBe("<body></body>")
    release()
    await updated
    expect(serialize(container)).toBe("<body><button>i0-0 second 1</button></body>")
    await root.setProps({ label: "third" })
    expect(serialize(container)).toBe("<body><button>i0-0 third 1</button></body>")
    app.unmount()
  })

  test("a new key in an island's props takes the old island away before the new one is set up", async () => {
    const { createIslandRoot } = await import("./island-root.ts")
    const calls: string[] = []
    let setups = 0
    const Counter = defineComponent({
      setup() {
        const instance = ++setups
        calls.push(`setup ${instance}`)
        onMounted(() => calls.push(`mounted ${instance}`))
        onBeforeUnmount(() => calls.push(`leaves ${instance}`))
        return () => h("button", instance)
      },
    })
    const ctx = islandContext()
    const root = createIslandRoot(Counter, { key: "a" }, ctx)
    const app = memoryRenderer.createApp(root.component)
    root.install(app)
    const container: MemoryNode = { tag: "body", children: [], parent: null }
    app.mount(container)
    await root.setProps({ key: "b" })
    expect(calls).toEqual(["setup 1", "mounted 1", "leaves 1", "setup 2", "mounted 2"])
    expect(serialize(container)).toBe("<body><button>2</button></body>")
    app.unmount()
  })

  test("a Link to a named route inside an island is HAMUR_E4105: an island ships no route table", async () => {
    const Island = { setup: () => () => h(Link, { to: { name: "post" } }, () => "Post") }
    await expect(renderComponent(Island, {}, islandContext())).rejects.toThrow(
      'HAMUR_E4105 Link to the route "post" cannot render in an island; give it a path',
    )
  })

  test("a Link inside an island takes the href its context gives for a path", async () => {
    const Island = { setup: () => () => h(Link, { to: "/a" }, () => "A") }
    const ctx = { ...islandContext(), href: (path: string) => `/shown${path}` }
    expect((await renderComponent(Island, {}, ctx)).html).toContain('href="/shown/a"')
  })

  test("a user's errorCaptured can stop a child error before the island app handles it", async () => {
    const ctx = islandContext()
    const calls: string[] = []
    ctx.app.hooks.hook("app:adapter", (instance) => {
      const app = instance as App
      app.config.errorHandler = () => void calls.push("app")
    })
    const Child = () => {
      throw new Error("child")
    }
    const Parent = defineComponent({
      errorCaptured(error) {
        calls.push((error as Error).message)
        return false
      },
      render: () => h(Child),
    })
    await renderComponent(Parent, {}, ctx)
    expect(calls).toEqual(["child"])
  })

  test("a plugin's errorHandler hears an island's error, and app.adapter is the page's app again after the island", async () => {
    const ctx = islandContext()
    const page = createSSRApp({ render: () => null })
    ctx.app.adapter = page
    const heard: unknown[] = []
    ctx.app.hooks.hook("app:adapter", (instance) => {
      if (instance !== page) (instance as App).config.errorHandler = (error) => void heard.push(error)
    })
    const Broken = {
      setup() {
        throw new Error("island broke")
      },
    }
    await expect(renderComponent(Broken, {}, ctx)).rejects.toThrow("island broke")
    expect(heard).toHaveLength(1)
    expect(ctx.app.adapter).toBe(page)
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
    expectMarkdownHtml(
      await text(
        (
          await render(
            context([{ id: "p", component: { setup: () => () => h(MarkdownTree, { value: MARKDOWN_AST }) } }]),
          )
        ).body,
      ),
    )
  })

  test("Vue SSR writes no innerHTML, textContent, .prop, style, key or ref from a prop; html nodes only with html", async () => {
    const page = async (props: Record<string, unknown>) =>
      text(
        (await render(context([{ id: "p", component: { setup: () => () => h(MarkdownTree, props as never) } }]))).body,
      )
    const out = await page({ value: PROPERTY_AST })
    expectPropertyHtml(out)
    expect(out).not.toContain("alert(5)")
    expect(out).not.toContain("<b>")
    expect(await page({ value: ["root", {}, ["html", {}, "<b>raw</b>"]], raw: (raw: string) => raw })).toContain(
      '<hamur-html style="display:contents"><b>raw</b></hamur-html>',
    )
  })

  test("a component node renders its component with declared props, the default slot and a slot per named slot; undeclared props fall through checked", async () => {
    const Alert = defineComponent({
      props: ["type"],
      setup:
        (props, { slots }) =>
        () =>
          h("div", { "data-type": props.type }, [
            h("div", { class: "title" }, slots.title?.()),
            h("div", { class: "body" }, slots.default?.()),
          ]),
    })
    const Badge = defineComponent({
      props: { color: String },
      setup:
        (props, { slots }) =>
        () =>
          h("span", { "data-color": props.color }, slots.default?.()),
    })
    const out = await text(
      (
        await render(
          context([
            {
              id: "p",
              component: {
                setup: () => () =>
                  h(MarkdownTree, { value: COMPONENT_AST, components: { alert: Alert, badge: Badge } }),
              },
            },
          ]),
        )
      ).body,
    )
    expectComponentHtml(out)
    const Plain = defineComponent({ setup: () => () => h("p", null, "plain") })
    const fallthrough = await text(
      (
        await render(
          context([
            {
              id: "p",
              component: {
                setup: () => () =>
                  h(MarkdownTree, {
                    value: ["plain", { title: "kept", onclick: "alert(7)", innerHTML: "<b>x</b>" }],
                    components: { plain: Plain },
                  }),
              },
            },
          ]),
        )
      ).body,
    )
    expect(fallthrough).toMatch(/<p\b[^>]*title="kept"[^>]*>plain<\/p>/)
    expect(fallthrough).not.toMatch(/alert\(7\)|<b>/)
  })
})

describe("an OG component template", () => {
  test("renders for its page with the title and inline style, no comment and no hydration key", async () => {
    const html = await renderOgComponent(
      renderComponent,
      {
        props: { title: String },
        setup: (props: { title: string }) => () =>
          h("div", { style: "display:flex;color:#fff" }, [h("h1", props.title)]),
      },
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

test("useRouter().navigate in an island throws on an island page and navigates on the client on a fully hydrated page", async () => {
  const ctx = {
    app: makeApp({ state: makeState(), config: { public: {} }, head: makeHead() }),
    route: route({ name: "post", path: "/post", fullPath: "/post" }),
    baseURL: "/",
    idPrefix: "i0",
  }
  const { createIslandRoot } = await import("./island-root.ts")
  const routerOn = async (context: Parameters<typeof createIslandRoot>[2]) => {
    let router: RouterApi | undefined
    const Probe = {
      setup() {
        router = useRouter()
        return () => h("p")
      },
    }
    const root = createIslandRoot(Probe, {}, context)
    const app = createSSRApp(root.component)
    root.install(app)
    await renderToString(app)
    return router!
  }
  const calls: unknown[] = []
  const navigator = {
    navigate: async (to: string, options?: { replace?: boolean }) => void calls.push([to, options]),
  }
  nameNavigateTo()
  try {
    const onIslandPage = await routerOn(ctx)
    expect(() => onIslandPage.navigate("/x")).toThrow(
      "navigate() is not available in an island; call navigateTo(to) of hamur/app",
    )
    const hydrated = await routerOn({ ...ctx, baseURL: "/app/", navigator })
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
    keys: ["islands/vue/Toggle", "islands/solid/Badge"],
    connects: [true],
  })
})

test("copying reactive link state tracks nested objects and array entries", () => {
  const state = reactive({ filters: [{ page: 1 }] })
  const copy = computed(() => plainState(state))
  expect(copy.value.filters[0]?.page).toBe(1)
  state.filters[0]!.page++
  expect(structuredClone(copy.value)).toEqual({ filters: [{ page: 2 }] })
  state.filters.push({ page: 3 })
  expect(copy.value.filters).toHaveLength(2)
})

test("Await distinguishes values with the same string representation", async () => {
  const input = ref<number | string>(0)
  const app = memoryRenderer.createApp({
    setup: () => () =>
      h(Await as never, { resolve: input.value }, { default: ({ value }: { value: unknown }) => h("b", typeof value) }),
  })
  const container: MemoryNode = { tag: "body", children: [], parent: null }
  app.mount(container)
  expect(serialize(container)).toContain("<b>number</b>")
  input.value = "0"
  await nextTick()
  expect(serialize(container)).toContain("<b>string</b>")
  app.unmount()
})
