import { afterEach, describe, expect, mock, test } from "bun:test"
import { createMemo, createRoot, createSignal as solidCreateSignal } from "solid-js"
import type { Component } from "solid-js"

let renderRoot: () => void = () => {}
let disposers: Array<() => void> = []
let remounts = 0
const disposeAll = () => {
  for (const dispose of disposers) dispose()
  disposers = []
}
mock.module("./runtime/client.ts", () => ({
  remountRoot() {
    remounts++
    disposeAll()
    renderRoot()
  },
}))

const { hotModule } = await import("./runtime/hmr.ts")
const { createSignal, createStore } = await import("./runtime/hmr-solid.ts")
type HotModule = ReturnType<typeof hotModule>

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** A root the way `render` makes one; `remountRoot` disposes every root and calls `renderRoot` again. */
function root(fn: () => void): () => void {
  return createRoot((dispose) => {
    disposers.push(dispose)
    fn()
    return dispose
  })
}

/** Calls a component the way Solid's dev `createComponent` (the build `hamur dev` serves) does: under an owner of its own. */
function create<P extends Record<string, any>>(component: Component<P>, props: P): void {
  createMemo(() => component(props))
}

/** Mounts `component` in a root, as `render` does. */
function mount(component: Component<object>): void {
  renderRoot = () => void root(() => create(component, {}))
  renderRoot()
}

let file = 0
/** One module version: what the generated tail of a `.tsx` module does when it is evaluated. */
function evaluate(
  previous: HotModule | undefined,
  signature: string,
  version: string,
  impl: Component<any>,
  dependencies: unknown[] = [],
) {
  const module = hotModule(previous, previous?.id ?? `app/pages/test-${file++}.tsx`, signature, version, dependencies)
  const component = module.component("default", impl)
  module.commit()
  return { module, component }
}

afterEach(disposeAll)

describe("solid hot runtime", () => {
  test("the second run's createSignal starts from the first run's value; a changed typeof starts fresh", async () => {
    const seen: unknown[] = []
    let set: ((value: number) => void) | undefined
    const first = evaluate(undefined, "s", "1", () => {
      const [count, setCount] = createSignal(0)
      seen.push(`v1:${count()}`)
      set = setCount
      return null
    })
    mount(first.component)
    set!(3)

    const second = evaluate(first.module, "s", "2", () => {
      const [count] = createSignal(0)
      seen.push(`v2:${count()}`)
      return null
    })
    expect(second.component).toBe(first.component)
    await settle()

    evaluate(second.module, "s", "3", () => {
      const [label] = createSignal("zero")
      seen.push(`v3:${label()}`)
      return null
    })
    await settle()
    expect(seen).toEqual(["v1:0", "v2:3", "v3:zero"])
  })

  test("createSignal<T>() and createSignal(null) keep their value once set, and so do the signals after them", async () => {
    const seen: unknown[] = []
    let set: { pick(value: string): void; empty(value: number): void; count(value: number): void } | undefined
    const body = () => {
      const [picked, pick] = createSignal<string>()
      const [empty, setEmpty] = createSignal<number | null>(null)
      const [count, setCount] = createSignal(0)
      seen.push([picked(), empty(), count()])
      set = { pick, empty: setEmpty, count: setCount }
      return null
    }
    const first = evaluate(undefined, "s", "1", body)
    mount(first.component)
    set!.pick("x")
    set!.empty(2)
    set!.count(5)
    evaluate(first.module, "s", "2", body)
    await settle()
    expect(seen.at(-1)).toEqual(["x", 2, 5])
  })

  test("a changed signature or a re-run without a source change (a dependency changed) starts fresh", async () => {
    const seen: unknown[] = []
    let set: ((value: number) => void) | undefined
    const body = (tag: string) => () => {
      const [count, setCount] = createSignal(0)
      seen.push(`${tag}:${count()}`)
      set = setCount
      return null
    }
    const hook = { version: 1 }
    const first = evaluate(undefined, "a", "1", body("a"), [hook])
    mount(first.component)
    set!(5)
    const second = evaluate(first.module, "a;b", "2", body("b"), [hook])
    await settle()
    set!(7)
    evaluate(second.module, "a;b", "2", body("c"), [{ version: 2 }])
    await settle()
    expect(seen).toEqual(["a:0", "b:0", "c:0"])
  })

  test("the same source run again with the same dependencies (Bun applying one save twice) keeps its values", async () => {
    const seen: unknown[] = []
    let set: ((value: number) => void) | undefined
    const body = () => {
      const [count, setCount] = createSignal(0)
      seen.push(count())
      set = setCount
      return null
    }
    const hook = {}
    const first = evaluate(undefined, "a", "1", body, [hook])
    mount(first.component)
    set!(3)
    const second = evaluate(first.module, "a", "2", body, [hook])
    await settle()
    evaluate(second.module, "a", "2", body, [hook])
    await settle()
    expect(seen).toEqual([0, 3, 3])
  })

  test("siblings under one parent keep their own values in render order; siblings whose parent is unknown start fresh", async () => {
    const values: Record<string, number> = {}
    const setters: Record<string, (value: number) => void> = {}
    const item = (props: { label: string }) => {
      const [value, set] = createSignal(0)
      values[props.label] = value()
      setters[props.label] = set
      return null
    }
    const first = evaluate(undefined, "s", "1", item)
    const parent = evaluate(undefined, "p", "1", () => {
      for (const label of ["A", "B", "C"]) create(first.component, { label })
      return null
    })
    mount(parent.component)
    setters.A!(1)
    setters.B!(2)
    setters.C!(3)
    const second = evaluate(first.module, "s", "2", item)
    await settle()
    expect(values).toEqual({ A: 1, B: 2, C: 3 })

    renderRoot = () => void root(() => ["A", "B", "C"].forEach((label) => create(second.component, { label })))
    disposeAll()
    renderRoot()
    setters.A!(4)
    evaluate(second.module, "s", "3", item)
    await settle()
    expect(values).toEqual({ A: 0, B: 0, C: 0 })
  })

  test("instances removed or added since the last render pass start fresh instead of taking another instance's value", async () => {
    const values: Record<string, number> = {}
    const setters: Record<string, (value: number) => void> = {}
    const item = (props: { label: string }) => {
      const [value, set] = createSignal(0)
      values[props.label] = value()
      setters[props.label] = set
      return null
    }
    const first = evaluate(undefined, "s", "1", item)
    const roots = new Map<string, () => void>()
    let order = ["A", "B", "C"]
    const mountItem = (label: string) =>
      roots.set(
        label,
        root(() => create(first.component, { label })),
      )
    renderRoot = () => order.forEach(mountItem)
    renderRoot()
    setters.A!(1)
    setters.B!(2)
    setters.C!(3)
    roots.get("A")!()
    order = ["B", "C", "D"]
    await settle()
    mountItem("D")
    setters.D!(4)
    delete values.A
    evaluate(first.module, "s", "2", item)
    await settle()
    expect(values).toEqual({ B: 0, C: 0, D: 0 })
  })

  test("rows under their own owner (a <For>) start fresh, so a reorder cannot hand a row another row's value", async () => {
    const values: Record<string, number> = {}
    const setters: Record<string, (value: number) => void> = {}
    const item = (props: { label: string }) => {
      const [value, set] = createSignal(0)
      values[props.label] = value()
      setters[props.label] = set
      return null
    }
    const first = evaluate(undefined, "s", "1", item)
    let order = ["A", "B"]
    renderRoot = () => void root(() => order.forEach((label) => root(() => create(first.component, { label }))))
    renderRoot()
    setters.A!(1)
    setters.B!(2)
    order = ["B", "A"]
    evaluate(first.module, "s", "2", item)
    await settle()
    expect(values).toEqual({ A: 0, B: 0 })
  })

  test("signals a loop in the body created for rows that are gone do not shift onto the remaining rows", async () => {
    const values: Record<string, number> = {}
    const setters: Record<string, (value: number) => void> = {}
    let rows = ["r0", "r1", "r2"]
    const row = (label: string) => {
      const [value, set] = createSignal(0)
      values[label] = value()
      setters[label] = set
    }
    const page = () => {
      rows.forEach(row)
      return null
    }
    const first = evaluate(undefined, "s", "1", page)
    mount(first.component)
    setters.r0!(10)
    setters.r1!(11)
    setters.r2!(12)
    rows = ["r1", "r2"]
    evaluate(first.module, "s", "2", page)
    await settle()
    expect([values.r1, values.r2]).toEqual([0, 0])
  })

  test("signals created under their own owner (a <For> row, a child component) are not carried by the parent", async () => {
    const seen: number[] = []
    let setRow: ((value: number) => void) | undefined
    let setOwn: ((value: number) => void) | undefined
    const page = () => {
      createRoot((dispose) => {
        const [value, set] = createSignal(0)
        seen.push(value())
        setRow = set
      })
      const [own, set] = createSignal(0)
      setOwn = set
      seen.push(own())
      return null
    }
    const first = evaluate(undefined, "s", "1", page)
    mount(first.component)
    setRow!(9)
    setOwn!(4)
    evaluate(first.module, "s", "2", page)
    await settle()
    expect(seen.slice(-2)).toEqual([0, 4])
  })

  test("createStore starts from the previous store's contents", async () => {
    const seen: unknown[] = []
    let push: ((item: string) => void) | undefined
    const body = () => {
      const [todos, setTodos] = createStore({ items: [] as string[] })
      seen.push(todos.items.join(","))
      push = (item) =>
        setTodos((draft) => {
          draft.items.push(item)
        })
      return null
    }
    const first = evaluate(undefined, "s", "1", body)
    mount(first.component)
    push!("milk")
    evaluate(first.module, "s", "2", body)
    await settle()
    expect(seen.at(-1)).toBe("milk")
  })

  test("without the import shim (redirect off) the remount runs fresh and does not throw", async () => {
    const seen: unknown[] = []
    let set: ((value: number) => void) | undefined
    const body = () => {
      const [count, setCount] = solidCreateSignal(0)
      seen.push(count())
      set = setCount
      return null
    }
    const before = remounts
    const first = evaluate(undefined, "s", "1", body)
    mount(first.component)
    set!(4)
    evaluate(first.module, "s", "2", body)
    await settle()
    expect(remounts).toBe(before + 1)
    expect(seen).toEqual([0, 0])
  })

  test("several modules re-evaluated by one update cause one remount", async () => {
    const before = remounts
    const a = hotModule(undefined, "app/a.tsx", "", "1")
    const b = hotModule(undefined, "app/b.tsx", "", "1")
    mount(a.component("default", () => null))
    hotModule(a, "app/a.tsx", "", "2").commit()
    hotModule(b, "app/b.tsx", "", "2").commit()
    await settle()
    expect(remounts).toBe(before + 1)
  })
})
