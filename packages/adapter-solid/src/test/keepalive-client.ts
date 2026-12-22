// Run by keepalive.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build: Solid renders into the fake DOM; prints JSON.
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { createComponent, createEffect, createSignal } = await import("solid-js")
const { installKeepAlive, mount, update } = await import("../runtime/client.ts")
installKeepAlive(await import("../keepalive.ts"))
const { Outlet, onPageActivated, onPageDeactivated, useData, useRoute } = await import("../index.ts")
const { createKeepAlive } = await import("../../../hamur/src/app/keepalive.ts")
const { KEEP_ALIVE_BASE } = await import("../../../hamur/src/app/keepalive-key.ts")
const { read } = await import("../../../hamur/src/app/read.ts")
type Context = Parameters<typeof update>[0]
type KeepAliveOption = Parameters<typeof createKeepAlive>[1]

const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

const counts = new Map<string, () => number>()
const setters = new Map<string, (value: number) => void>()
const log: string[] = []
const seen = new Set<string>()
const reads = { own: read(() => "") }
const pages = new Map<string, () => null>()
function page(name: string): () => null {
  let component = pages.get(name)
  if (!component) {
    component = () => {
      const [count, setCount] = createSignal(0)
      counts.set(name, count)
      setters.set(name, setCount)
      const route = useRoute()
      const data = useData()
      const held = useData(reads)
      createEffect(
        () => `${name} ${route().path} ${String(data())} ${String(held().own)}`,
        (value) => void seen.add(value),
      )
      onPageActivated(() => log.push(`+${name}`))
      onPageDeactivated(() => log.push(`-${name}`))
      return null
    }
    pages.set(name, component)
  }
  return component
}
const Layout = () => createComponent(Outlet as () => null, {})

async function run(
  option: KeepAliveOption,
  steps: string[],
  set: Record<string, number>,
  layout = true,
): Promise<Record<string, number>> {
  counts.clear()
  log.length = 0
  seen.clear()
  const keep = createKeepAlive(KEEP_ALIVE_BASE, option)
  const dom = createFakeDom()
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
    const payload = { data: { [name]: name }, reads: { [name]: { own: `read ${name}` } } }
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
      root: dom.root,
    } as unknown as Context
  }
  const [first, ...rest] = steps
  await mount(context(first!))
  await settle()
  const visited = new Set([first!])
  const shown = async (name: string) => {
    if (set[name] !== undefined) setters.get(name)!(set[name])
    await settle()
  }
  await shown(first!)
  for (const name of rest) {
    update(context(name))
    await settle()
    if (!visited.has(name)) await shown(name)
    visited.add(name)
  }
  return Object.fromEntries(Object.keys(set).map((name) => [name, counts.get(name)!()]))
}

const kept = await run(true, ["a", "b", "a"], { a: 3 })
const keptLog = [...log]
const keptSeen = [...seen].sort()
const unkept = await run(false, ["a", "b", "a"], { a: 3 })
const unkeptLog = [...log]
const twelve = Array.from({ length: 12 }, (_, index) => `p${index + 1}`)
const eleventh = await run(true, [...twelve, "p2", "p1"], { p1: 3, p2: 3 })
const layoutless = await run(true, ["a", "b", "a"], { a: 3 }, false)
console.log(JSON.stringify({ kept, keptLog, keptSeen, unkept, unkeptLog, eleventh, layoutless }))
