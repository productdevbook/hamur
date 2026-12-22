// Run by keepalive.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime: Svelte renders into the fake DOM; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { installKeepAlive, mount, update } = await import("../runtime/client.ts")
installKeepAlive(await import("../KeptOutlet.svelte"))
const { default: KeepPage } = (await import("./KeepPage.svelte")) as unknown as {
  default: (anchor: unknown, props: unknown) => unknown
}
const { default: Layout } = await import("./KeepLayout.svelte")
const { probe } = await import("./keepalive-probe.ts")
const { createKeepAlive } = await import("../../../hamur/src/app/keepalive.ts")
const { KEEP_ALIVE_BASE } = await import("../../../hamur/src/app/keepalive-key.ts")
type Context = Parameters<typeof update>[0]
type KeepAliveOption = Parameters<typeof createKeepAlive>[1]

const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

const pages = new Map<string, (anchor: unknown, props: unknown) => unknown>()
function page(name: string): (anchor: unknown, props: unknown) => unknown {
  let component = pages.get(name)
  if (!component) {
    component = (anchor, props) => KeepPage(anchor, props)
    pages.set(name, component)
  }
  return component
}

async function run(
  option: KeepAliveOption,
  steps: string[],
  set: Record<string, number>,
  layout = true,
): Promise<Record<string, number>> {
  probe.counts.clear()
  probe.log.length = 0
  probe.seen.clear()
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
          { id: name, component: page(name), props: { name }, reads: { own: { code: true } } },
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
    if (set[name] !== undefined) probe.setters.get(name)!(set[name])
    await settle()
  }
  await shown(first!)
  for (const name of rest) {
    update(context(name))
    await settle()
    if (!visited.has(name)) await shown(name)
    visited.add(name)
  }
  return Object.fromEntries(Object.keys(set).map((name) => [name, probe.counts.get(name)!()]))
}

const kept = await run(true, ["a", "b", "a"], { a: 3 })
const keptLog = [...probe.log]
const keptSeen = [...probe.seen].sort()
const unkept = await run(false, ["a", "b", "a"], { a: 3 })
const unkeptLog = [...probe.log]
const twelve = Array.from({ length: 12 }, (_, index) => `p${index + 1}`)
const eleventh = await run(true, [...twelve, "p2", "p1"], { p1: 3, p2: 3 })
const layoutless = await run(true, ["a", "b", "a"], { a: 3 }, false)
console.log(JSON.stringify({ kept, keptLog, keptSeen, unkept, unkeptLog, eleventh, layoutless }))
