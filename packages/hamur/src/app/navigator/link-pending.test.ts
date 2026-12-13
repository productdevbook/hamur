import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { redirect } from "../redirect.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import { linkPending } from "../link-pending.ts"
import { bindNavigator, install, makeNavigator, page, root, uninstall, until, windowListeners } from "./test-helpers.ts"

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

describe("link pending marks", () => {
  class Anchor {
    attrs = new Map<string, string>()
    classes = new Set<string>()
    constructor(href: string) {
      this.attrs.set("href", href)
      this.attrs.set("data-hamur-prefetch", "hover")
    }
    getAttribute(name: string) {
      return this.attrs.get(name) ?? null
    }
    setAttribute(name: string, value: string) {
      this.attrs.set(name, value)
    }
    removeAttribute(name: string) {
      this.attrs.delete(name)
    }
    classList = {
      add: (...tokens: string[]) => tokens.forEach((token) => this.classes.add(token)),
      remove: (...tokens: string[]) => tokens.forEach((token) => this.classes.delete(token)),
      contains: (token: string) => this.classes.has(token),
    }
    get marked() {
      return this.attrs.get("aria-busy") === "true" && this.classes.has("router-link-pending")
    }
    get clean() {
      return !this.attrs.has("aria-busy") && this.classes.size === 0
    }
  }
  const slow = (name: string, path: string, ms = 60): LazyRoute => ({
    ...page(name, path),
    hasLoader: true,
    sharedLoader: async () => ({ load: () => Bun.sleep(ms).then(() => ({})) }),
  })
  let anchors: Anchor[]

  function open(extra: Partial<NavigatorOptions> = {}, updates: string[] = []) {
    anchors = [new Anchor("/slow"), new Anchor("/other"), new Anchor("/plain")]
    ;(document as unknown as { querySelectorAll: (selector: string) => Anchor[] }).querySelectorAll = (selector) =>
      selector.startsWith("a[data-hamur-prefetch]") ? anchors : []
    const redirecting: LazyRoute = {
      ...page("old", "/old"),
      component: async () => ({ default: "old", meta: { middleware: [() => redirect("/slow")] } }),
    }
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        slow("slow", "/slow"),
        page("plain", "/plain"),
        redirecting,
        { ...slow("held", "/held"), pending: async () => ({ default: "Pending" }) },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update: (ctx) => void updates.push(ctx.tree.components.map((entry) => entry.id).join(",")) },
      ...extra,
    })
    return navigator
  }

  test("the anchor of the target is marked while the navigation runs and clean once it ended; the others never are", async () => {
    const app = open()
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false, false])
    expect(anchors[1]!.clean && anchors[2]!.clean).toBe(true)
    await done
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a navigation a guard cancelled leaves nothing marked", async () => {
    const app = open()
    app.beforeEach((to) => to.path !== "/slow")
    await app.navigate("/slow").catch(() => {})
    await Bun.sleep(5)
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a superseded navigation hands the marks to the one that replaced it", async () => {
    const app = open()
    const first = app.navigate("/slow").catch(() => {})
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    await app.navigate("/plain")
    await first
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a redirect moves the marks to the anchors of the new target", async () => {
    const app = open()
    anchors.push(new Anchor("/old"))
    const seen: boolean[][] = []
    app.subscribe(() => seen.push(anchors.map((anchor) => anchor.marked)))
    const done = app.navigate("/old")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false, false, false])
    await done
    expect(seen).toContainEqual([false, false, false, true])
    expect(seen).toContainEqual([true, false, false, false])
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("an aria-busy the app set is kept", async () => {
    const app = open()
    anchors[0]!.attrs.set("aria-busy", "false")
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.classes.has("router-link-pending"))
    expect(anchors[0]!.getAttribute("aria-busy")).toBe("false")
    await done
    expect(anchors[0]!.getAttribute("aria-busy")).toBe("false")
  })

  test("an anchor added before the pending tree paints is marked by that paint", async () => {
    const updates: string[] = []
    let showPending = () => {}
    const pendingReady = new Promise<void>((resolve) => (showPending = resolve))
    let finish = () => {}
    const finished = new Promise<void>((resolve) => (finish = resolve))
    const shell: LazyRoute = {
      ...page("shell", "/shell"),
      children: [
        page("shell-a", "/shell/a"),
        {
          ...page("shell-held", "/shell/held"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => finished.then(() => ({})) }),
          pending: () => pendingReady.then(() => ({ default: "Pending" })),
        },
      ],
    }
    const app = open({ routes: [page("index", "/"), shell], navigation: { pendingMs: 30, pendingMinMs: 0 } }, updates)
    await app.navigate("/shell/a")
    updates.length = 0
    const done = app.navigate("/shell/held")
    await until(() => app.get().state === "loading")
    const added = new Anchor("/shell/held")
    anchors.push(added)
    expect(added.clean).toBe(true)
    showPending()
    await until(() => updates.some((ids) => ids.includes("shell-held:pending")) && added.marked)
    expect(updates.some((ids) => ids.includes("shell-held:pending"))).toBe(true)
    expect(added.marked).toBe(true)
    finish()
    await done
    expect(added.clean).toBe(true)
  })

  test("without the pending-components feature a navigation still turns pending true and paints no pending tree", async () => {
    const updates: string[] = []
    let finish = () => {}
    const finished = new Promise<void>((resolve) => (finish = resolve))
    const shell: LazyRoute = {
      ...page("shell", "/shell"),
      children: [
        page("shell-a", "/shell/a"),
        {
          ...page("shell-held", "/shell/held"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => finished.then(() => ({})) }),
          pending: async () => ({ default: "Pending" }),
        },
      ],
    }
    const app = open(
      {
        routes: [page("index", "/"), shell],
        navigation: { pendingMs: 30, pendingMinMs: 0 },
        features: { pendingComponents: undefined },
      },
      updates,
    )
    await app.navigate("/shell/a")
    updates.length = 0
    const done = app.navigate("/shell/held")
    await until(() => app.get().pending)
    await Bun.sleep(30)
    expect(updates.some((ids) => ids.includes("shell-held:pending"))).toBe(false)
    finish()
    await done
    expect(updates.at(-1)).toContain("shell-held")
  })

  test("a rewritten route is pending under the URL asked for", async () => {
    open({
      routes: [page("index", "/"), slow("new-x", "/new/:x")],
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/old/**", "/new/**"]] },
    })
    anchors.length = 0
    anchors.push(new Anchor("/old/a"), new Anchor("/other"))
    const done = navigator!.navigate("/old/a")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false])
    await done
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a link to the URL before trailingSlash redirect canonicalised it is pending", async () => {
    open({ routes: [page("index", "/"), slow("slow", "/slow")], trailingSlash: "redirect" })
    anchors.length = 0
    anchors.push(new Anchor("/slow/"))
    const done = navigator!.navigate("/slow/")
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("restoring the page from the bfcache marks the anchors of the navigation still in flight again", async () => {
    const app = open()
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.marked)
    for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
    expect(anchors[0]!.clean).toBe(true)
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted: false } as never)
    expect(anchors[0]!.clean).toBe(true)
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted: true } as never)
    expect(anchors[0]!.marked).toBe(true)
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("the link marks and a useLinkStatus() read through get() do not hold the commit", async () => {
    let release = () => {}
    const loaded = new Promise<void>((resolve) => (release = resolve))
    const app = open({
      routes: [
        page("index", "/"),
        {
          ...page("slow", "/slow"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => loaded.then(() => ({})) }),
        },
      ],
      navigation: { pendingMs: 20, pendingMinMs: 600_000 },
    })
    const done = app.navigate("/slow")
    await until(() => app.peek().pending && anchors[0]!.marked)
    expect(linkPending("/slow", app.get())).toBe(true)
    release()
    await until(() => new URL(location.href).pathname === "/slow")
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("destroy while a navigation runs leaves nothing marked", async () => {
    const app = open()
    const done = app.navigate("/slow").catch(() => {})
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    app.destroy()
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
    await done
  })
})
