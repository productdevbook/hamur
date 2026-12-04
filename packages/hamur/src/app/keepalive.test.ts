import { describe, expect, test } from "bun:test"
import { APP_ROOT_ID, type RenderEntry, type RenderTree, type ResolvedRoute } from "../adapter/types.ts"
import { createError } from "./error.ts"
import { createKeepAlive } from "./keepalive.ts"
import { KEEP_ALIVE_BASE, keepAliveKey, keepAliveMax, keepsAlive, markKeepAlive } from "./keepalive-key.ts"

type Level = { name: string; path: string; meta?: ResolvedRoute["meta"]; key?: string }

function route(levels: readonly Level[], params: Record<string, string> = {}): ResolvedRoute {
  const meta = Object.assign({}, ...levels.map((level) => level.meta ?? {}))
  const last = levels.at(-1)!
  return {
    name: last.name,
    path: last.path,
    fullPath: last.path,
    params,
    query: {},
    search: {},
    hash: "",
    meta,
    matched: levels.map((level) => ({ name: level.name, path: level.path, meta: level.meta ?? {} })),
  }
}

function tree(levels: readonly Level[], layout: string | null = "default"): RenderTree {
  const pages: RenderEntry[] = levels.map((level) => ({
    id: level.name,
    component: level.name,
    ...(level.key === undefined ? {} : { key: level.key }),
  }))
  return { components: layout === null ? pages : [{ id: `layout:${layout}`, component: layout }, ...pages] }
}

const A = { name: "a", path: "/a" } as const
const B = { name: "b", path: "/b" } as const
const P = { name: "p", path: "/p" } as const
const PX = { name: "p-x", path: "/p/x" } as const
const PY = { name: "p-y", path: "/p/y" } as const
const USER = { name: "users-id", path: "/users/:id" } as const

function screens(option: Parameters<typeof createKeepAlive>[1]) {
  const keep = createKeepAlive(KEEP_ALIVE_BASE, option)
  return (levels: readonly Level[], layout?: string | null, params?: Record<string, string>) => {
    const shown = route(levels, params)
    const payload = { data: { [levels.at(-1)!.name]: levels.at(-1)!.name } }
    return { tree: keep.paint(tree(levels, layout), shown, payload), route: shown, payload }
  }
}

const keys = (entry: Pick<RenderEntry, "kept"> | undefined) => (entry?.kept ?? []).map((unit) => unit.key)

describe("the option and the key", () => {
  test("app.keepalive true is { max: 10 }; meta.keepalive overrides it either way", () => {
    expect(keepAliveMax(true)).toBe(10)
    expect(keepAliveMax({})).toBe(10)
    expect(keepAliveMax({ max: 3 })).toBe(3)
    expect(keepsAlive({}, true)).toBe(true)
    expect(keepsAlive({}, {})).toBe(true)
    expect(keepsAlive({}, false)).toBe(false)
    expect(keepsAlive({}, undefined)).toBe(false)
    expect(keepsAlive({ keepalive: false }, true)).toBe(false)
    expect(keepsAlive({ keepalive: true }, false)).toBe(true)
  })

  test("the key is the entry id with the params of its pattern, or its id with meta.key", () => {
    expect(keepAliveKey({ id: "a", component: null }, route([A]))).toBe("a")
    expect(keepAliveKey({ id: "users-id", component: null }, route([USER], { id: "7" }))).toBe('users-id:["7"]')
    expect(keepAliveKey({ id: "users-id", component: null, key: "k" }, route([USER], { id: "7" }))).toBe("users-id#k")
  })

  test("markKeepAlive marks the page entries of a route that keeps its pages, never the app root, the layout or a pending entry", () => {
    const marked = markKeepAlive(
      {
        components: [
          { id: APP_ROOT_ID, component: null },
          { id: "layout:default", component: null },
          { id: "p", component: null },
          { id: "p-x:pending", component: null, pending: true },
        ],
      },
      route([P]),
      true,
    )
    expect(marked.components.map((entry) => entry.keepalive)).toEqual([undefined, undefined, "p", undefined])
    expect(markKeepAlive(tree([A]), route([A]), false).components.map((entry) => entry.keepalive)).toEqual([
      undefined,
      undefined,
    ])
    expect(markKeepAlive(tree([A]), route([{ ...A, meta: { keepalive: true } }]), false).components[1]!.keepalive).toBe(
      "a",
    )
  })
})

describe("the kept units", () => {
  test("a page left with keepalive is kept in the layout with the tree, payload and route it was shown with, and shown again when the target has its key", () => {
    const show = screens(true)
    const first = show([A])
    const second = show([B])
    const layout = second.tree.components[0]!
    expect(keys(layout)).toEqual(["a"])
    expect(layout.kept![0]!.tree).toEqual({ components: [first.tree.components[1]!] })
    expect(layout.kept![0]!.payload).toBe(first.payload)
    expect(layout.kept![0]!.route).toBe(first.route)
    expect(second.tree.components[1]!.keepalive).toBe("b")
    const third = show([A])
    expect(keys(third.tree.components[0])).toEqual(["b"])
    expect(third.tree.components[1]!.keepalive).toBe("a")
  })

  test("without keepalive nothing is kept, and meta.keepalive: false leaves a page out of an app that keeps", () => {
    const off = screens(false)
    off([A])
    expect(off([B]).tree.components[0]!.kept).toBeUndefined()
    const on = screens(true)
    on([{ ...A, meta: { keepalive: false } }])
    expect(on([B]).tree.components[0]!.kept).toEqual([])
  })

  test("the same page with other own params is another unit", () => {
    const show = screens(true)
    show([USER], "default", { id: "1" })
    const next = show([USER], "default", { id: "2" })
    expect(keys(next.tree.components[0])).toEqual(['users-id:["1"]'])
    expect(next.tree.components[1]!.keepalive).toBe('users-id:["2"]')
  })

  test("an eleventh kept unit drops the least recently shown", () => {
    const show = screens(true)
    const names = Array.from({ length: 12 }, (_, index) => `p${index + 1}`)
    let last
    for (const name of names) last = show([{ name, path: `/${name}` }])
    expect(keys(last!.tree.components[0])).toEqual(names.slice(1, 11))
    const small = screens({ max: 2 })
    for (const name of ["a", "b", "c", "d"]) last = small([{ name, path: `/${name}` }])
    expect(keys(last!.tree.components[0])).toEqual(["b", "c"])
  })

  test("a change of layout drops every unit", () => {
    const show = screens(true)
    show([A])
    show([B])
    const other = show([A], "wide")
    expect(other.tree.components[0]!.kept).toEqual([])
    expect(other.tree.components[1]!.keepalive).toBe("a")
  })

  test("a unit lives in the outlet of the entry above it, and goes when that entry leaves unkept", () => {
    const show = screens(true)
    show([P, PY])
    const inner = show([
      { ...P, meta: { keepalive: false } },
      { ...PX, meta: { keepalive: false } },
    ])
    expect(keys(inner.tree.components[1])).toEqual(["p-y"])
    expect(inner.tree.components[1]!.keepalive).toBeUndefined()
    const away = show([A])
    expect(away.tree.components[0]!.kept).toEqual([])
  })

  test("the route on screen decides: a parent shown under a route with meta.keepalive: false is not kept, though it was marked when it appeared", () => {
    const show = screens(true)
    show([P, PY])
    const off = show([P, { ...PX, meta: { keepalive: false } }])
    expect(off.tree.components[1]!.keepalive).toBeUndefined()
    expect(off.tree.components[2]!.keepalive).toBeUndefined()
    expect(show([A]).tree.components[0]!.kept).toEqual([])
    const on = screens(true)
    on([
      { ...P, meta: { keepalive: false } },
      { ...PX, meta: { keepalive: false } },
    ])
    expect(on([P, PY]).tree.components[1]!.keepalive).toBe("p")
    expect(keys(on([A]).tree.components[0])).toEqual(["p"])
  })

  test("in an app with no layout and no app root the top-level units sit on the tree", () => {
    const show = screens(true)
    show([A], null)
    const second = show([B], null)
    expect(keys(second.tree)).toEqual(["a"])
    const third = show([A], null)
    expect(keys(third.tree)).toEqual(["b"])
    expect(third.tree.components[0]!.keepalive).toBe("a")
  })

  test("while keep-alive is on, the tree's top and every entry whose outlet renders a page level have kept, empty when they hold nothing", () => {
    const keep = createKeepAlive(KEEP_ALIVE_BASE, true)
    const top = keep.paint(tree([P, PX], null), route([P, PX]), {})
    expect(top.kept).toEqual([])
    expect(top.components.map((entry) => entry.kept)).toEqual([[], undefined])
    const framed = markKeepAlive(
      {
        components: [
          { id: APP_ROOT_ID, component: null },
          { id: "layout:default", component: null },
          { id: "p", component: null },
        ],
      },
      route([P]),
      true,
    )
    expect(framed.kept).toBeUndefined()
    expect(framed.components.map((entry) => entry.kept)).toEqual([undefined, [], undefined])
    expect(markKeepAlive(tree([A]), route([A]), false).components[0]!.kept).toBeUndefined()
  })

  test("a unit holds the useAsyncData entries in use when it was kept until it is dropped, or until the update that shows it again settled", () => {
    const events: string[] = []
    let count = 0
    const retain = () => {
      const id = ++count
      events.push(`hold ${id}`)
      return () => void events.push(`release ${id}`)
    }
    const keep = createKeepAlive(KEEP_ALIVE_BASE, { max: 1 }, retain)
    keep.paint(tree([A]), route([A]), {})
    keep.paint(tree([B]), route([B]), {})
    expect(events).toEqual(["hold 1"])
    keep.paint(tree([A]), route([A]), {})
    expect(events).toEqual(["hold 1", "hold 2"])
    keep.settled()
    expect(events).toEqual(["hold 1", "hold 2", "release 1"])
    keep.paint(tree([{ name: "c", path: "/c" }]), route([{ name: "c", path: "/c" }]), {})
    expect(events).toEqual(["hold 1", "hold 2", "release 1", "hold 3", "release 2"])
  })

  test("a kept parent takes the units of its outlet along, and brings them back", () => {
    const show = screens(true)
    show([P, PX])
    show([P, PY])
    const away = show([A])
    const unit = away.tree.components[0]!.kept![0]!
    expect(unit.key).toBe("p")
    expect(keys(unit.tree.components[0])).toEqual(["p-x"])
    const back = show([P, PX])
    expect(keys(back.tree.components[0])).toEqual(["a"])
    expect(keys(back.tree.components[1])).toEqual(["p-y"])
    expect(back.tree.components[2]!.keepalive).toBe("p-x")
  })

  test("a pending tree in the leaving page's place keeps it, and the commit after it keeps it too", () => {
    const keep = createKeepAlive(KEEP_ALIVE_BASE, true)
    const screen = route([A])
    keep.paint(tree([A]), screen, {})
    const pending = keep.paint(
      {
        components: [
          { id: "layout:default", component: null },
          { id: "b:pending", component: null, pending: true },
        ],
      },
      screen,
      {},
    )
    expect(keys(pending.components[0])).toEqual(["a"])
    const committed = keep.paint(tree([B]), route([B]), {})
    expect(keys(committed.components[0])).toEqual(["a"])
    expect(committed.components[1]!.keepalive).toBe("b")
  })

  test("the error page drops every unit", () => {
    const keep = createKeepAlive(KEEP_ALIVE_BASE, true)
    keep.paint(tree([A]), route([A]), {})
    keep.paint(tree([B]), route([B]), {})
    keep.paint({ components: [{ id: "error", component: null }], error: createError({ status: 500 }) }, route([B]), {})
    expect(keep.paint(tree([A]), route([A]), {}).components[0]!.kept).toEqual([])
  })

  test("a repaint of the page on screen keeps the units and the key", () => {
    const show = screens(true)
    show([A])
    show([B])
    const again = show([B])
    expect(keys(again.tree.components[0])).toEqual(["a"])
    expect(again.tree.components[1]!.keepalive).toBe("b")
  })
})
