import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import { MAX_REDIRECTS, redirect } from "../redirect.ts"
import { createError } from "../error.ts"
import { startPreviewMode, type DraftPage } from "../preview.ts"
import { createRouterApi } from "../router-api.ts"
import { routeStateOf } from "../../adapter/route-state.ts"
import type { ResolvedRoute } from "../../adapter/types.ts"
import {
  assigned,
  bindNavigator,
  browserReplaceState,
  documentListeners,
  install,
  installHead,
  quiet,
  makeNavigator,
  page,
  pop,
  readPage,
  root,
  shownData,
  testApp,
  uninstall,
  until,
  windowListeners,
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

describe("intercepting routes and route masks", () => {
  type Outlet = { components: Array<{ id: string }>; route?: ResolvedRoute }
  const settle = () => Bun.sleep(5)
  const pathname = () => new URL(location.href).pathname
  const at = (name: string, path: string, params: ResolvedRoute["params"] = {}): ResolvedRoute => ({
    name,
    path,
    fullPath: path,
    params,
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  })
  const photo = page("photo-id", "/photo/:id")
  const modal: LazyRoute = {
    ...readPage("feed@modal-photo-id", "/photo/:id", ({ id }) => ({ photo: id })),
    intercept: "..",
  }
  const feed: LazyRoute = {
    ...page("feed", "/feed"),
    slots: { modal: { routes: [], default: async () => ({ default: "modal-default" }), intercepts: [modal] } },
  }

  function open(
    path: string,
    route: ResolvedRoute,
    routes: LazyRoute[] = [feed, photo, page("photos", "/photos")],
    features?: NavigatorOptions["features"],
    app = testApp(),
    extra: Partial<NavigatorOptions> = {},
  ) {
    browserReplaceState.call(history, history.state, "", path)
    // A new document: the fake removeEventListener keeps a destroyed navigator's listeners.
    windowListeners.clear()
    documentListeners.clear()
    const updates: Array<{ route: string; outlet?: Outlet; data: Record<string, unknown>; mask?: string }> = []
    navigator = makeNavigator({
      root,
      routes,
      route,
      baseURL: "/",
      app,
      payload: { route: route.name, data: {}, state: {}, config: {}, serverRendered: true },
      ...(features ? { features } : {}),
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            outlet: ctx.tree.components.find((entry) => entry.id === "feed")?.outlets?.modal as Outlet | undefined,
            data: shownData(ctx.payload),
            mask: routeStateOf(ctx).mask,
          }),
      },
      ...extra,
    })
    return { updates, navigator }
  }

  const gallery = (extra: Partial<NavigatorOptions>, slot = modal) =>
    open(
      "/feed",
      at("feed", "/feed"),
      [{ ...feed, slots: { modal: { routes: [], intercepts: [slot] } } }, photo, page("photos", "/photos")],
      undefined,
      testApp(),
      extra,
    ).navigator

  test.each([true, false])("an intercepted redirect stops at a loop (same target: %s)", async (same) => {
    const navigator = gallery({})
    let redirects = 0
    navigator.beforeEach((to) => {
      if (++redirects > MAX_REDIRECTS + 1) return false
      return same || to.path === "/photo/2" ? "/photo/1" : "/photo/2"
    })
    let complete: Promise<void> | undefined
    navigator.onBeforeNavigate((nav) => {
      complete ??= nav.complete
    })
    await quiet(async () => {
      await navigator.navigate("/photo/1")
    })
    expect(redirects).toBe(same ? 1 : MAX_REDIRECTS + 1)
    await expect(complete!).rejects.toThrow("Redirect loop")
  })

  test.each(["middleware", "read"])("an intercepted %s redirect can replace the document", async (source) => {
    const move = () => redirect("/photos", { document: true, replace: true })
    const navigator =
      source === "middleware"
        ? gallery({ middleware: [{ name: "photo", load: async () => ({ default: () => move() }) }] })
        : gallery({}, { ...readPage(modal.name, modal.path, () => Promise.reject(move())), intercept: ".." })
    await navigator.navigate("/photo/1")
    expect(assigned).toEqual(["replace http://localhost/photos"])
  })

  test.each(["guard", "read"])(
    "an intercepted %s redirect waits for the destination's cancellation",
    async (source) => {
      const navigator =
        source === "guard"
          ? gallery({})
          : gallery(
              {},
              {
                ...readPage(modal.name, modal.path, () => Promise.reject(redirect("/photos"))),
                intercept: "..",
              },
            )
      navigator.beforeEach(async (to) => {
        if (to.path === "/photos") {
          await Promise.resolve()
          return false
        }
        if (source === "guard") return "/photos"
      })
      expect(await navigator.navigate("/photo/1")).toEqual({ type: "cancelled" })
    },
  )

  test("Back releases a slot stylesheet shared by successive photos and keeps the background", async () => {
    const dom = installHead([{ href: "/feed.css" }])
    const navigator = gallery({ cssURL: async (key) => (key === "route/" + modal.name ? "/modal.css" : undefined) })
    const background = history.state
    const going = navigator.navigate("/photo/1")
    await until(() => !!dom.find("/modal.css"))
    dom.find("/modal.css").fire("load")
    await going
    await navigator.navigate("/photo/2")
    expect(dom.hrefs()).toContain("/modal.css")
    pop("/feed", background)
    await settle()
    expect(dom.hrefs()).toEqual(["/feed.css"])
  })

  for (const move of ["Back", "Back to pushState", "replace slot"]) {
    test(move + " keeps the old slot styled until the adapter finishes", async () => {
      const dom = installHead([{ href: "/feed.css" }])
      const note: LazyRoute = { ...page("note", "/note"), intercept: ".." }
      const both = { ...feed, slots: { modal: { routes: [], intercepts: [modal, note] } } }
      const gate = Promise.withResolvers<void>()
      let waiting = false
      let closing = false
      const { navigator } = open(
        "/feed",
        at("feed", "/feed"),
        [both, photo, page("note", "/note")],
        undefined,
        testApp(),
        {
          cssURL: async (key) => (key === "route/" + modal.name ? "/modal.css" : undefined),
          adapter: {
            async update() {
              if (!closing) return
              waiting = true
              await gate.promise
            },
          },
        },
      )
      const shallow = move === "Back to pushState"
      if (shallow) {
        navigator.pushState("/feed?tab=2", { tab: 2 })
        await settle()
      }
      const background = history.state
      const going = navigator.navigate("/photo/1")
      await until(() => !!dom.find("/modal.css"))
      dom.find("/modal.css").fire("load")
      await going
      closing = true
      const next =
        move === "replace slot" ? navigator.navigate("/note") : pop(shallow ? "/feed?tab=2" : "/feed", background)
      await until(() => waiting)
      const during = dom.hrefs()
      gate.resolve()
      await next
      await settle()
      expect(during).toContain("/modal.css")
      expect(dom.hrefs()).toEqual(["/feed.css"])
    })
  }

  test("a superseded slot releases styles that finish loading after cancellation", async () => {
    const dom = installHead([])
    const navigator = gallery({ cssURL: async (key) => (key === "route/" + modal.name ? "/modal.css" : undefined) })
    const going = navigator.navigate("/photo/1")
    await until(() => !!dom.find("/modal.css"))
    navigator.beforeEach(() => false)
    await navigator.navigate("/photos")
    dom.find("/modal.css").fire("load")
    await going
    expect(dom.hrefs()).toEqual([])
  })

  test("from /feed, /photo/1 keeps feed and renders the intercepting page in its slot; back restores /feed, forward the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    const feedEntry = history.state
    await navigator.navigate("/photo/1")
    expect(pathname()).toBe("/photo/1")
    expect(navigator.currentRoute.name).toBe("feed")
    const shown = updates.at(-1)!
    expect(shown.route).toBe("feed")
    expect(shown.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    expect(shown.outlet!.route).toMatchObject({ name: "feed@modal-photo-id", path: "/photo/1", params: { id: "1" } })
    expect(shown.data["feed@modal-photo-id"]).toEqual({ photo: "1" })
    const photoEntry = history.state as { hamurKey: string; hamurBackground?: string }
    expect(photoEntry.hamurBackground).toBe("/feed")

    pop("/feed", feedEntry)
    await settle()
    expect(pathname()).toBe("/feed")
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet).toEqual({
      components: [{ id: "feed@modal:default", component: "modal-default" }],
    } as never)

    pop("/photo/1", photoEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    expect((history.state as { hamurKey: string }).hamurKey).toBe(photoEntry.hamurKey)
  })

  test("a draft page gives the reads of the intercepting page on screen, and paints it with others", async () => {
    const key = Symbol.for("hamur.draftPage")
    const app = testApp()
    startPreviewMode(app, true)
    try {
      const { updates, navigator } = open("/feed", at("feed", "/feed"), undefined, undefined, app)
      const feedEntry = history.state
      await navigator.navigate("/photo/1")
      const shared = (globalThis as Record<symbol, unknown>)[key] as DraftPage
      expect(shared.data()).toEqual({ "feed@modal-photo-id": { page: { photo: "1" } } })
      await shared.show({ "feed@modal-photo-id": { page: { photo: "typed" } } })
      expect(updates.at(-1)!.data["feed@modal-photo-id"]).toEqual({ photo: "typed" })
      expect(shared.data()).toEqual({ "feed@modal-photo-id": { page: { photo: "typed" } } })

      pop("/feed", feedEntry)
      await settle()
      expect(shared.data()).toEqual({})
      expect(updates.at(-1)!.data).not.toHaveProperty("feed@modal-photo-id")
      await shared.show({ "feed@modal-photo-id": { page: { photo: "gone" } } })
      expect(shared.data()).toEqual({})
      expect(updates.at(-1)!.data).not.toHaveProperty("feed@modal-photo-id")
    } finally {
      delete (globalThis as Record<symbol, unknown>)[key]
    }
  })

  test("an intercepting page that takes the place of another takes its reads off the draft page", async () => {
    const key = Symbol.for("hamur.draftPage")
    const app = testApp()
    startPreviewMode(app, true)
    const note: LazyRoute = {
      ...readPage("feed@modal-note-id", "/note/:id", ({ id }) => ({ note: id })),
      intercept: "..",
    }
    const both = { ...feed, slots: { modal: { routes: [], intercepts: [modal, note] } } }
    try {
      const { navigator } = open(
        "/feed",
        at("feed", "/feed"),
        [both, photo, page("note-id", "/note/:id")],
        undefined,
        app,
      )
      await navigator.navigate("/photo/1")
      await navigator.navigate("/note/2")
      const shared = (globalThis as Record<symbol, unknown>)[key] as DraftPage
      expect(shared.data()).toEqual({ "feed@modal-note-id": { page: { note: "2" } } })
    } finally {
      delete (globalThis as Record<symbol, unknown>)[key]
    }
  })

  test("without the intercepts feature, /photo/1 from /feed renders the photo page itself", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), undefined, { intercepts: undefined })
    await navigator.navigate("/photo/1")
    expect(pathname()).toBe("/photo/1")
    expect(navigator.currentRoute.name).toBe("photo-id")
    expect(updates.at(-1)!.route).toBe("photo-id")
    expect((history.state as { hamurBackground?: string }).hamurBackground).toBeUndefined()
  })

  const islandPhoto: LazyRoute = { ...photo, islands: true }

  test("an intercept opens in the slot of the page on screen when its target is an island page", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), [feed, islandPhoto])
    await navigator.navigate("/photo/1")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    expect(pathname()).toBe("/photo/1")
    expect(assigned).toEqual([])
  })

  test("without the intercepts feature, an island page loads as a document", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), [feed, islandPhoto], { intercepts: undefined })
    await navigator.navigate("/photo/1")
    expect(updates).toEqual([])
    expect(assigned).toEqual(["http://localhost/photo/1"])
  })

  test("a navigation that is not intercepted clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    await navigator.navigate("/photo/1")
    await navigator.navigate("/feed?tab=2")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
    expect(updates.at(-1)!.data["feed@modal-photo-id"]).toBeUndefined()
  })

  test("a hash link to the page kept is no hash-only navigation while the slot shows an intercepting route: it clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    await navigator.navigate("/photo/1")
    await navigator.navigate("/feed#comments")
    expect(new URL(location.href).hash).toBe("#comments")
    expect(pathname()).toBe("/feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
  })

  test("back to a pushState entry of the page kept clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    navigator.pushState("/feed?tab=2", { tab: 2 })
    await settle()
    const shallowEntry = history.state
    await navigator.navigate("/photo/1")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    pop("/feed?tab=2", shallowEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
  })

  test("a reload of /photo/1 resolves /photo/1 alone, and history no longer brings the slot back", async () => {
    const first = open("/feed", at("feed", "/feed"))
    const feedEntry = history.state
    await first.navigator.navigate("/photo/1")
    first.navigator.destroy()
    const { updates } = open("/photo/1", at("photo-id", "/photo/1", { id: "1" }))
    const reloaded = history.state as { hamurBackground?: string }
    expect(reloaded.hamurBackground).toBeUndefined()
    expect(navigator!.currentRoute.name).toBe("photo-id")
    pop("/feed", feedEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    pop("/photo/1", reloaded)
    await settle()
    expect(updates.at(-1)!.route).toBe("photo-id")
    expect(updates.at(-1)!.outlet).toBeUndefined()
  })

  test("navigate(to, { mask }) renders to under the mask's URL; back and forward restore it; useRoute().mask is the address bar", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), [
      page("feed", "/feed"),
      photo,
      page("photos", "/photos"),
    ])
    const feedEntry = history.state
    await navigator.navigate("/photo/1", { mask: "/photos" })
    expect(pathname()).toBe("/photos")
    expect(updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
    expect(navigator.currentRoute).toMatchObject({ name: "photo-id", params: { id: "1" }, mask: "/photos" })
    const masked = history.state as { hamurMask?: unknown }
    expect(masked.hamurMask).toEqual({ to: "http://localhost/photo/1", unmaskOnReload: true })
    pop("/feed", feedEntry)
    await settle()
    expect(updates.at(-1)).toMatchObject({ route: "feed", mask: undefined })
    pop("/photos", masked)
    await settle()
    expect(pathname()).toBe("/photos")
    expect(updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
  })

  test("a reload of a masked entry keeps the mask's own page, unless unmaskOnReload: false", async () => {
    const routes = [page("feed", "/feed"), photo, page("photos", "/photos")]
    const first = open("/feed", at("feed", "/feed"), routes)
    await first.navigator.navigate("/photo/1", { mask: "/photos" })
    first.navigator.destroy()
    const kept = open("/photos", at("photos", "/photos"), routes)
    navigatorReady(kept.navigator)
    await settle()
    expect((history.state as { hamurMask?: unknown }).hamurMask).toBeUndefined()
    expect(kept.updates).toEqual([])
    expect(kept.navigator.currentRoute.mask).toBeUndefined()
    kept.navigator.destroy()

    const again = open("/feed", at("feed", "/feed"), routes)
    await again.navigator.navigate("/photo/1", { mask: "/photos", unmaskOnReload: false })
    again.navigator.destroy()
    const unmasked = open("/photos", at("photos", "/photos"), routes)
    navigatorReady(unmasked.navigator)
    await settle()
    expect(pathname()).toBe("/photos")
    expect(unmasked.updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
    expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
      to: "http://localhost/photo/1",
      unmaskOnReload: false,
    })
  })

  test("a click on a link with data-hamur-mask navigates with the mask, unmaskOnReload false from data-hamur-unmask; an external mask is dropped", async () => {
    const routes = [page("feed", "/feed"), photo, page("photos", "/photos")]
    const { navigator } = open("/feed", at("feed", "/feed"), routes)
    const link = (mask: string, attributes: Record<string, string> = {}) => ({
      getAttribute: (name: string) =>
        name === "href" ? "/photo/1" : name === "data-hamur-mask" ? mask : (attributes[name] ?? null),
      hasAttribute: () => false,
    })
    const click = async (target: unknown, goesTo: string) => {
      Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          composedPath: () => [target],
          button: 0,
          defaultPrevented: false,
          preventDefault() {},
        } as never)
      await until(() => pathname() === goesTo && navigator.get().state === "idle")
    }
    try {
      await click(link("/photos"), "/photos")
      expect(pathname()).toBe("/photos")
      expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
        to: "http://localhost/photo/1",
        unmaskOnReload: true,
      })
      await navigator.navigate("/feed")
      await click(link("/photos", { "data-hamur-unmask": "false" }), "/photos")
      expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
        to: "http://localhost/photo/1",
        unmaskOnReload: false,
      })
      await navigator.navigate("/feed")
      await click(link("https://other.site/x"), "/photo/1")
      expect(pathname()).toBe("/photo/1")
    } finally {
      delete (globalThis as Record<string, unknown>).HTMLAnchorElement
    }
  })

  test("a superseded slot stops before the next guard", async () => {
    const { navigator } = open("/feed", at("feed", "/feed"))
    const started = Promise.withResolvers<void>()
    const gate = Promise.withResolvers<void>()
    const seen: string[] = []
    navigator.beforeEach(async (to) => {
      if (to.path !== "/photo/1") return
      started.resolve()
      await gate.promise
    })
    navigator.beforeEach((to) => void seen.push(to.path))
    const old = navigator.navigate("/photo/1")
    await started.promise
    await navigator.navigate("/photos")
    gate.resolve()
    await old
    expect(seen).toEqual(["/photos"])
  })

  test("a failing read of the intercepting route shows its boundary in the slot and keeps the page", async () => {
    const broken: LazyRoute = {
      ...readPage("feed@modal-photo-id", "/photo/:id", () =>
        Promise.reject(createError({ status: 503, message: "no photo" })),
      ),
      intercept: "..",
    }
    const opened = (covering: Partial<LazyRoute>) => {
      const slot = { routes: [], intercepts: [{ ...broken, ...covering }] }
      return open("/feed", at("feed", "/feed"), [{ ...feed, slots: { modal: slot } }, photo])
    }
    const original = console.error
    console.error = () => {}
    try {
      const { updates, navigator } = opened({ error: async () => ({ default: "PhotoError" }) })
      await navigator.navigate("/photo/1")
      expect(updates.at(-1)!.route).toBe("feed")
      expect(updates.at(-1)!.outlet!.components).toMatchObject([
        {
          id: "feed@modal-photo-id:error",
          component: "PhotoError",
          props: { error: { status: 503, url: "/photo/1" } },
        },
      ])
      expect(assigned).toEqual([])
      navigator.destroy()
      const uncovered = opened({})
      await uncovered.navigator.navigate("/photo/1")
      expect(assigned).toEqual(["http://localhost/photo/1"])
    } finally {
      console.error = original
    }
  })

  test('navigate(to, { relative: "route" }) resolves against the filled pattern of the route on screen; without it the URL decides', async () => {
    const routes = [page("user", "/users/:id"), page("users", "/users"), page("user-edit", "/users/:id/edit")]
    const user = { ...at("user", "/users/5/", { id: "5" }), matched: [{ name: "user", path: "/users/:id", meta: {} }] }
    const { navigator } = open("/users/5/", user, routes)
    await navigator.navigate("..", { relative: "route" })
    expect(pathname()).toBe("/users")
    await navigator.navigate("/users/5/")
    await navigator.navigate("./edit", { relative: "route" })
    expect(pathname()).toBe("/users/5/edit")
  })

  test("useRouter().navigate puts mask under app.baseURL as it does to", async () => {
    const calls: unknown[] = []
    const api = createRouterApi({
      navigator: { navigate: async (...args: unknown[]) => void calls.push(args) } as never,
      baseURL: "/base/",
    })
    await api.navigate("/photo/1", { mask: "/photos" })
    expect(calls).toEqual([["/base/photo/1", { mask: "/base/photos" }]])
  })
})
