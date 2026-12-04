import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { OVERLAY_HOOK, type OverlayHook } from "hamur/adapter/dev"
import { host, hotModule, stable, type HotModule } from "./runtime/hmr.ts"

/** A component context the way Svelte keeps one: context lookups walk up to the parents, teardowns run on destroy. */
interface Context {
  parent?: Context
  map: Map<unknown, unknown>
  teardowns: Array<() => void>
}

let current: Context | undefined
let reloads = 0
host.getContext = ((key: unknown) => {
  for (let context = current; context; context = context.parent) if (context.map.has(key)) return context.map.get(key)
  return undefined
}) as typeof host.getContext
host.setContext = ((key: unknown, value: unknown) => (current!.map.set(key, value), value)) as typeof host.setContext
host.onDestroy = (fn) => void current!.teardowns.push(fn)
host.untrack = (fn) => fn()
host.reload = () => void reloads++
const hook: OverlayHook = { errors: [], failed: false }
;(globalThis as Record<string, unknown>)[OVERLAY_HOOK] = hook

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
const info = spyOn(console, "info").mockImplementation(() => {})
const warn = spyOn(console, "warn").mockImplementation(() => {})

interface Mounted {
  context: Context
  values: unknown[]
  destroy(): void
}

/** What a transformed instance script does: `enter()`, `take` per recorded state, `read` at the end. */
function create(module: HotModule, parent: Mounted | undefined, initial: unknown[]): Mounted {
  const context: Context = { parent: parent?.context, map: new Map(), teardowns: [] }
  const previous = current
  current = context
  try {
    const instance = module.enter()
    const mounted: Mounted = {
      context,
      values: initial.map((init, i) => instance.take(i, init)),
      destroy: () => context.teardowns.forEach((fn) => fn()),
    }
    instance.read(() => mounted.values)
    return mounted
  } finally {
    current = previous
  }
}

let file = 0
const version = (previous: HotModule | undefined, signature = "count=$state(0)", hash = "1", deps: object[] = []) =>
  hotModule(previous, previous?.id ?? `app/test-${file++}.svelte`, signature, hash, deps)

afterAll(() => {
  info.mockRestore()
  warn.mockRestore()
  delete (globalThis as Record<string, unknown>)[OVERLAY_HOOK]
})

beforeEach(() => {
  reloads = 0
  hook.failed = false
  info.mockClear()
})

describe("svelte hot runtime", () => {
  test("the swapped instance takes its values; outside a window a new instance starts fresh", async () => {
    const v1 = version(undefined)
    const old = create(v1, undefined, [0])
    old.values[0] = 3
    const v2 = version(v1)
    old.destroy()
    expect(create(v2, undefined, [0]).values).toEqual([3])
    await settle()
    expect(create(v2, undefined, [0]).values).toEqual([0])
  })

  test("a module that runs again before the window closes takes the values of its newest instance", async () => {
    const v1 = version(undefined)
    const old = create(v1, undefined, [0])
    old.values[0] = 3
    const v2 = version(v1)
    old.destroy()
    const first = create(v2, undefined, [0])
    const v3 = version(v2)
    first.destroy()
    expect(create(v3, undefined, [0]).values).toEqual([3])
    await settle()
  })

  test("components created again below a swapped one take their values by position", async () => {
    const [app, layout, page] = [version(undefined), version(undefined), version(undefined)]
    const a = create(app, undefined, [0])
    const l = create(layout, a, [0])
    const p = create(page, l, [0])
    a.values[0] = 1
    l.values[0] = 2
    p.values[0] = 3
    const app2 = version(app)
    p.destroy()
    l.destroy()
    a.destroy()
    const a2 = create(app2, undefined, [0])
    const l2 = create(layout, a2, [0])
    expect([a2.values, l2.values, create(page, l2, [0]).values]).toEqual([[1], [2], [3]])
    await settle()
  })

  test("a changed signature starts that module fresh while the components below keep theirs", async () => {
    const [parent, child] = [version(undefined), version(undefined)]
    const p = create(parent, undefined, [0])
    const c = create(child, p, [0])
    p.values[0] = 3
    c.values[0] = 3
    const parent2 = version(parent, "count=$state(0);extra=$state(1)")
    c.destroy()
    p.destroy()
    const p2 = create(parent2, undefined, [0, 1])
    expect([p2.values, create(child, p2, [0]).values]).toEqual([[0, 1], [3]])
    expect(info).toHaveBeenCalledWith(`[hamur] hot: ${parent.id} state reset (signature changed)`)
    await settle()
  })

  test("a run with the same source and another dependency namespace starts fresh; the same namespaces keep state", async () => {
    const dep = {}
    const v1 = version(undefined, "count=$state(0)", "7", [dep])
    const old = create(v1, undefined, [0])
    old.values[0] = 3
    const twice = version(v1, "count=$state(0)", "7", [dep])
    old.destroy()
    const kept = create(twice, undefined, [0])
    expect(kept.values).toEqual([3])
    await settle()
    const rerun = version(twice, "count=$state(0)", "7", [{}])
    kept.destroy()
    expect(create(rerun, undefined, [0]).values).toEqual([0])
    expect(info).toHaveBeenCalledWith(`[hamur] hot: ${v1.id} state reset (a dependency changed)`)
    await settle()
  })

  test("a kept value whose type no longer matches starts from its initializer; nullish counts as a match", async () => {
    const v1 = version(undefined, "a=$state(0);b=$state(null);c=$state(0)")
    const old = create(v1, undefined, [0, null, 0])
    old.values = ["three", "set", null]
    const v2 = version(v1, "a=$state(0);b=$state(null);c=$state(0)")
    old.destroy()
    expect(create(v2, undefined, [0, null, 0]).values).toEqual([0, "set", null])
    await settle()
  })

  test("siblings of one module under one parent are never matched by position", async () => {
    const [list, row] = [version(undefined), version(undefined)]
    const l = create(list, undefined, [])
    const rows = [create(row, l, [0]), create(row, l, [0])]
    rows[0]!.values[0] = 1
    rows[1]!.values[0] = 2
    const list2 = version(list)
    rows[1]!.destroy()
    rows[0]!.destroy()
    l.destroy()
    const l2 = create(list2, undefined, [])
    expect([create(row, l2, [0]).values, create(row, l2, [0]).values]).toEqual([[0], [0]])
    await settle()
  })

  test("each row of an edited module takes its own values when swapped one after another", async () => {
    const row = version(undefined)
    const rows = [create(row, undefined, [0]), create(row, undefined, [0])]
    rows[0]!.values[0] = 1
    rows[1]!.values[0] = 2
    const row2 = version(row)
    rows[0]!.destroy()
    const first = create(row2, undefined, [0])
    rows[1]!.destroy()
    expect([first.values, create(row2, undefined, [0]).values]).toEqual([[1], [2]])
    await settle()
  })

  test("an error during the window reloads the document; a quiet window does not", async () => {
    const v1 = version(undefined)
    create(v1, undefined, [0])
    version(v1)
    await settle()
    expect(reloads).toBe(0)
    version(v1)
    hook.failed = true
    await settle()
    expect(reloads).toBe(1)
  })

  test("stable gives the first recorded version of a module, and anything unknown as is", () => {
    const v1 = version(undefined)
    const first = () => {}
    const second = () => {}
    v1.component(first)
    const v2 = version(v1)
    v2.component(second)
    expect(stable(second)).toBe(first)
    expect(stable(first)).toBe(first)
    const unknown = () => {}
    expect(stable(unknown)).toBe(unknown)
    expect(stable(undefined)).toBeUndefined()
    expect((globalThis as Record<symbol, unknown>)[Symbol.for("hamur.svelte.hot")]).toBe(stable)
  })
})

describe("svelte hot runtime fallbacks when Svelte's HMR output changes", () => {
  test("the new instance is created before the old one is destroyed: it starts fresh", async () => {
    const v1 = version(undefined)
    const old = create(v1, undefined, [0])
    old.values[0] = 3
    const v2 = version(v1)
    const next = create(v2, undefined, [0])
    old.destroy()
    expect(next.values).toEqual([0])
    expect(reloads).toBe(0)
    await settle()
  })

  test("onDestroy never runs: the new instance gets another key and starts fresh", async () => {
    const [parent, child] = [version(undefined), version(undefined)]
    const p = create(parent, undefined, [0])
    const c = create(child, p, [0])
    c.values[0] = 3
    const child2 = version(child)
    expect(create(child2, p, [0]).values).toEqual([0])
    await settle()
  })

  test("no `export default <Name>;` line: nothing is recorded and Nest renders the import it was given", () => {
    const v1 = version(undefined)
    const component = () => {}
    version(v1)
    expect(stable(component)).toBe(component)
  })

  test("a wrapper renders an older version after an update: reload, and Nest renders the import it was given from then on", async () => {
    const v1 = version(undefined)
    const first = () => {}
    v1.component(first)
    const v2 = version(v1)
    const second = () => {}
    v2.component(second)
    create(v1, undefined, [0])
    expect(reloads).toBe(1)
    expect(warn).toHaveBeenCalledWith(`[hamur] hot: ${v1.id} rendered an older version; reloading`)
    expect(stable(second)).toBe(second)
    await settle()
  })
})
