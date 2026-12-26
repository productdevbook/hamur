import { expect, test } from "bun:test"
import { createRenderer, h, nextTick, ref, watch } from "vue"
import type { ClientContext } from "hamur/adapter"
import { createKeepAlive } from "../../hamur/src/app/keepalive.ts"
import { KEEP_ALIVE_BASE } from "../../hamur/src/app/keepalive-key.ts"
import { read } from "../../hamur/src/app/read.ts"
import { createRoot, installKeepAlive } from "./context.ts"
import * as keptOutlet from "./keepalive.ts"
import { onPageActivated, onPageDeactivated, useData } from "./index.ts"

installKeepAlive(keptOutlet)

interface Node {
  tag?: string
  text?: string
  children: Node[]
  parent: Node | null
}

const renderer = createRenderer<Node, Node>({
  createElement: (tag) => ({ tag, children: [], parent: null }),
  createText: (text) => ({ text, children: [], parent: null }),
  createComment: (text) => ({ text, children: [], parent: null }),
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

const counts = new Map<string, number>()
const setters = new Map<string, (value: number) => void>()
const log: string[] = []
const seen = new Set<string>()
const reads = { own: read(() => "") }
const pages = new Map<string, object>()
function page(name: string): object {
  let component = pages.get(name)
  if (!component) {
    component = {
      setup() {
        const count = ref(0)
        setters.set(name, (value) => void (count.value = value))
        const held = useData(reads)
        watch(
          () => String(held.value.own),
          (value) => void seen.add(`${name} ${value}`),
          { immediate: true, flush: "sync" },
        )
        onPageActivated(() => log.push(`+${name}`))
        onPageDeactivated(() => log.push(`-${name}`))
        return () => {
          counts.set(name, count.value)
          return h("p", String(count.value))
        }
      },
    }
    pages.set(name, component)
  }
  return component
}
const Layout = {
  setup:
    (_: unknown, { slots }: { slots: { default?: () => unknown } }) =>
    () =>
      h("main", slots.default?.() as never),
}

async function run(
  option: Parameters<typeof createKeepAlive>[1],
  steps: string[],
  set: Record<string, number>,
  layout = true,
): Promise<{ counts: Record<string, number>; log: string[] }> {
  counts.clear()
  log.length = 0
  seen.clear()
  const keep = createKeepAlive(KEEP_ALIVE_BASE, option)
  const context = (name: string) => {
    const route = {
      name,
      path: `/${name}`,
      fullPath: `/${name}`,
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [{ name, path: `/${name}`, meta: {} }],
    }
    const payload = { data: {}, reads: { [name]: { own: `read ${name}` } } }
    const tree = keep.paint(
      {
        components: [
          ...(layout ? [{ id: "layout:default", component: Layout }] : []),
          { id: name, component: page(name), reads: { own: { code: true } } },
        ],
      },
      route as never,
      payload,
    )
    return {
      url: new URL(`http://localhost/${name}`),
      route,
      tree,
      payload,
      head: {},
      app: {},
      baseURL: "/",
      href: (to: string) => to,
    } as unknown as ClientContext
  }
  const [first, ...rest] = steps
  const root = createRoot(context(first!))
  const app = renderer.createApp(root.component)
  root.install(app)
  app.mount({ tag: "body", children: [], parent: null })
  const visited = new Set<string>()
  const shown = async (name: string) => {
    if (!visited.has(name) && set[name] !== undefined) setters.get(name)!(set[name])
    visited.add(name)
    await nextTick()
  }
  await shown(first!)
  for (const name of rest) {
    await root.update(context(name))
    await shown(name)
  }
  const result = {
    counts: Object.fromEntries(Object.keys(set).map((name) => [name, counts.get(name)!])),
    log: [...log],
  }
  app.unmount()
  return result
}

test("a kept page keeps its instance in KeepAlive across /a → /b → /a and runs onPageActivated/onPageDeactivated on each show and hide", async () => {
  expect(await run(true, ["a", "b", "a"], { a: 3 })).toEqual({ counts: { a: 3 }, log: ["+a", "-a", "+b", "-b", "+a"] })
  expect([...seen].sort()).toEqual(["a read a", "b read b"])
})

test("without keepalive the page mounts again at 0, and the hooks run on mount and unmount", async () => {
  const { counts, log } = await run(false, ["a", "b", "a"], { a: 3 })
  expect(counts).toEqual({ a: 0 })
  expect(log.filter((line) => line.endsWith("a"))).toEqual(["+a", "-a", "+a"])
  expect(log.filter((line) => line.endsWith("b"))).toEqual(["+b", "-b"])
})

test("an eleventh kept page drops the first, least recently shown", async () => {
  const twelve = Array.from({ length: 12 }, (_, index) => `p${index + 1}`)
  expect((await run(true, [...twelve, "p2", "p1"], { p1: 3, p2: 3 })).counts).toEqual({ p1: 0, p2: 3 })
})

test("in an app with no layout a top-level page is kept beside the tree's first entry", async () => {
  expect((await run(true, ["a", "b", "a"], { a: 3 }, false)).counts).toEqual({ a: 3 })
})

test("a page on screen keeps its state when the last unit beside it is dropped", async () => {
  let setParent = (_: number) => {}
  let parentCount = -1
  const Parent = {
    setup(_: unknown, { slots }: { slots: { default?: () => unknown } }) {
      const count = ref(0)
      setParent = (value) => void (count.value = value)
      return () => {
        parentCount = count.value
        return h("section", slots.default?.() as never)
      }
    },
  }
  const keep = createKeepAlive(KEEP_ALIVE_BASE, { max: 1 })
  const context = (levels: Array<{ name: string; path: string; component: unknown }>) => {
    const route = {
      name: levels.at(-1)!.name,
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: levels.map(({ name, path }) => ({ name, path, meta: {} })),
    }
    const names = levels.map(({ name }) => name)
    const payload = { data: {}, reads: Object.fromEntries(names.map((name) => [name, { own: name }])) }
    const tree = keep.paint(
      {
        components: [
          { id: "layout:default", component: Layout },
          ...levels.map(({ name, component }) => ({ id: name, component, reads: { own: { code: true as const } } })),
        ],
      },
      route as never,
      payload,
    )
    return {
      url: new URL("http://localhost/"),
      route,
      tree,
      payload,
      head: {},
      app: {},
      baseURL: "/",
      href: (to: string) => to,
    } as unknown as ClientContext
  }
  const a = [{ name: "a", path: "/a", component: page("a") }]
  const px = [
    { name: "p", path: "/p", component: Parent },
    { name: "p-x", path: "/p/x", component: page("p-x") },
  ]
  const py = [
    { name: "p", path: "/p", component: Parent },
    { name: "p-y", path: "/p/y", component: page("p-y") },
  ]
  const root = createRoot(context(a))
  const app = renderer.createApp(root.component)
  root.install(app)
  app.mount({ tag: "body", children: [], parent: null })
  await root.update(context(px))
  setParent(3)
  await nextTick()
  const last = context(py)
  expect(last.tree.components[0]!.kept).toEqual([])
  await root.update(last)
  expect(parentCount).toBe(3)
  app.unmount()
})

test("an evicted page releases its definition while nested units keep theirs", () => {
  const definitions = new Map(["now", "parent", "child", "old"].map((key) => [key, {}]))
  keptOutlet.prunePages(definitions, {
    components: [{ keepalive: "now" }],
    kept: [{ key: "parent", tree: { components: [{ kept: [{ key: "child", tree: { components: [] } }] }] } }],
  } as never)
  expect([...definitions.keys()]).toEqual(["now", "parent", "child"])
})
