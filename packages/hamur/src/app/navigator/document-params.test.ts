import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createFixedSource } from "../fixed-params.ts"
import { redirect } from "../redirect.ts"
import type { LazyRoute } from "../routes.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import {
  assigned,
  documentListeners,
  hoverAnchor,
  install,
  makeNavigator,
  page,
  pop,
  prefetchSetup,
  readPage,
  root,
  settle,
  testApp,
  uninstall,
  until,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
const realFetch = globalThis.fetch
let asked: string[]
beforeEach(install)
beforeEach(() => {
  asked = []
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return Response.json({ names: ["client"], sets: [] })
  }) as unknown as typeof fetch
})
afterEach(() => {
  globalThis.fetch = realFetch
  uninstall(navigator)
  navigator = undefined
})

const at = (path: string) => `http://localhost${path}`

for (const reads of [false, true])
  describe(`a route with fixedParams "document" ${reads ? "with" : "without"} reads`, () => {
    /** Opens a document at `path`; `ran` lists each chunk, middleware and read of the route that ran. */
    const open = (path: string, options: Partial<NavigatorOptions> = {}) => {
      history.replaceState(null, "", path)
      const ran: string[] = []
      const shown: string[] = []
      const orders = page("clients-client-orders", "/clients/:client/orders")
      const client: LazyRoute = {
        ...(reads
          ? readPage("clients-client", "/clients/:client", () => (ran.push("read"), { ok: true }))
          : page("clients-client", "/clients/:client")),
        fixedParams: "document",
        children: [orders],
        component: async () => {
          ran.push("chunk")
          return { default: "client", meta: { middleware: [() => void ran.push("middleware")] } }
        },
      }
      const old: LazyRoute = {
        ...page("old", "/old"),
        component: async () => ({
          default: "old",
          meta: { middleware: [() => redirect("/clients/b", { replace: true })] },
        }),
      }
      const made = makeNavigator({
        root,
        routes: [page("index", "/"), page("plain", "/plain"), page("teams", "/teams/:client"), old, client],
        baseURL: "/",
        payload: {},
        app: testApp(),
        fixedParams: createFixedSource("/", "/_hamur/", "b1"),
        adapter: { update: (ctx) => void shown.push(ctx.url.pathname + ctx.url.search) },
        navigation: { repaint: false },
        ...options,
      })
      navigator = made
      return { navigator: made, ran, shown }
    }

    test("navigate() to it from another page is a document load that runs nothing", async () => {
      const { navigator, ran, shown } = open("/")
      await navigator.navigate("/clients/a")
      expect(assigned).toEqual([at("/clients/a")])
      expect([ran, shown, asked]).toEqual([[], [], []])
    })

    test("replace(), and a redirect with replace, load the document in place of the entry", async () => {
      const { navigator, ran } = open("/")
      await navigator.replace("/clients/a", { state: { from: "home" } })
      await navigator.navigate("/old")
      expect(assigned).toEqual([`replace ${at("/clients/a")}`, `replace ${at("/clients/b")}`])
      expect(ran).toEqual([])
    })

    test("a page with the same param of the same value does not stand for it", async () => {
      const { navigator, ran } = open("/teams/a")
      await navigator.navigate("/clients/a")
      expect(assigned).toEqual([at("/clients/a")])
      expect(ran).toEqual([])
    })

    test("another set than the document's is a document load, also of a child page", async () => {
      for (const to of ["/clients/b", "/clients/b/orders"]) {
        assigned.length = 0
        const { navigator, ran } = open("/clients/a")
        await navigator.navigate(to)
        expect(assigned).toEqual([at(to)])
        expect(ran).toEqual([])
        navigator.destroy()
      }
    })

    test("a link to another set is a document load", async () => {
      Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
      try {
        const { ran } = open("/clients/a")
        const attributes: Record<string, string> = { href: "/clients/b" }
        const target = {
          getAttribute: (name: string) => attributes[name] ?? null,
          hasAttribute: (name: string) => name in attributes,
        }
        for (const fn of documentListeners.get("click") ?? [])
          fn({
            target: { closest: () => target },
            composedPath: () => [target],
            button: 0,
            defaultPrevented: false,
            preventDefault() {},
          } as never)
        await until(() => assigned.length > 0)
        expect(assigned).toEqual([at("/clients/b")])
        expect(ran).toEqual([])
      } finally {
        delete (globalThis as Record<string, unknown>).HTMLAnchorElement
      }
    })

    test("the document's set stays in the app for another query, a child page and a return to it", async () => {
      const { navigator, shown } = open("/clients/a")
      await navigator.navigate("/clients/a?tab=2")
      await navigator.navigate("/clients/a/orders")
      await navigator.navigate("/plain")
      await navigator.navigate("/clients/a")
      const own = history.state
      await navigator.navigate("/plain")
      expect(shown).toEqual(["/clients/a?tab=2", "/clients/a/orders", "/plain", "/clients/a", "/plain"])
      pop("/clients/a", own)
      await until(() => shown.length === 6)
      await settle()
      expect(shown.at(-1)).toBe("/clients/a")
      expect([assigned, asked]).toEqual([[], []])
    })

    test("back or forward to another set reloads the entry", async () => {
      const { navigator, ran, shown } = open("/plain")
      await navigator.navigate("/")
      shown.length = 0
      pop("/clients/b", { hamurKey: "b", hamurIndex: 0 })
      await until(() => assigned.length > 0)
      expect(assigned).toEqual(["reload"])
      expect([ran, shown]).toEqual([[], []])
    })

    test("after a document that shows an error its own address loads again", async () => {
      const { navigator, ran } = open("/clients/c", {
        errorPage: "E",
        payload: { error: { status: 404, message: "Page Not Found: /clients/c" } },
        error: { status: 404, message: "Page Not Found: /clients/c" } as never,
      })
      await navigator.navigate("/clients/c")
      expect(assigned).toEqual([`replace ${at("/clients/c")}`])
      expect(ran).toEqual([])
    })

    test("prefetch() of it, of the document's set too, is skipped and sends nothing", async () => {
      const { navigator, ran } = open("/clients/a")
      for (const to of ["/clients/a", "/clients/b", "/clients/b/orders"])
        expect(await navigator.prefetch(to)).toEqual({ type: "skipped" })
      expect([ran, asked]).toEqual([[], []])
    })
  })

test("no link prefetches it: hover, visible, or data-hamur-reload", async () => {
  const appended: unknown[] = []
  const { showAll, runIdle, hover, hoverOn, cleanup, requests } = prefetchSetup(undefined, {
    routes: [
      page("index", "/"),
      {
        ...page("post", "/blog/:slug", true),
        fixedParams: "document",
        component: async () => {
          throw new Error("loaded")
        },
      },
    ],
    fixedParams: createFixedSource("/", "/_hamur/", "b1"),
  })
  ;(document as unknown as { head: unknown }).head = { append: (link: unknown) => void appended.push(link) }
  class ReloadAnchor extends hoverAnchor {
    override hasAttribute(name: string) {
      return name === "data-hamur-reload" || super.hasAttribute(name)
    }
  }
  try {
    showAll()
    await runIdle()
    hover()
    hoverOn(new ReloadAnchor("/blog/x"))
    await Bun.sleep(80)
    expect([requests, asked, appended]).toEqual([[], [], []])
  } finally {
    cleanup()
  }
})
