import { afterEach, describe, expect, test } from "bun:test"
import { noteOutlet } from "../adapter/outlet.ts"
import { setDevWarnings } from "../app/dev-warn.ts"
import type { LayoutLoader } from "../app/routes.ts"
import { createAppHandler, type AppHandlerOptions, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { defineHandler, nameServerFunction } from "./function.ts"

const slowPage: LazyRoute = {
  name: "slow",
  path: "/slow",
  hasLoader: true,
  children: [],
  component: async () => ({ default: "slow" }),
  loader: async () => ({ load: async () => (await Bun.sleep(90), {}) }),
}
const nested = (parent: string): LazyRoute => ({
  name: parent,
  path: `/${parent}`,
  children: [
    { name: `${parent}-child`, path: `/${parent}/child`, children: [], component: async () => ({ default: "child" }) },
  ],
  component: async () => ({ default: parent }),
})

function start(
  routes: LazyRoute[],
  options: Partial<AppHandlerOptions>,
  render?: AppHandlerOptions["adapter"]["render"],
) {
  const lines: string[] = []
  const handler = createAppHandler({
    routes,
    adapter: { render: render ?? (async () => ({ body: "<p>page</p>" })) },
    rootId: "r",
    errorPage: "E",
    writeLine: (_level, line) => void lines.push(line),
    ...options,
  })
  const get = (path: string) =>
    handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
  return { get, handler, lines }
}

const html = (response: Response) => response.text()

test("with devSlowWarning a loader still running logs one line, and a production handler logs none", async () => {
  const dev = start([slowPage], { dev: true, devSlowWarning: 20 })
  await html(await dev.get("/slow"))
  await Bun.sleep(40)
  expect(dev.lines.filter((line) => line.includes("is still running"))).toEqual([
    "[hamur] " + diagnostic("HAMUR_W1239", "loader of slow is still running after 0.02 s (/slow)"),
  ])

  const production = start([slowPage], { devSlowWarning: 20 })
  await html(await production.get("/slow"))
  await Bun.sleep(40)
  expect(production.lines.filter((line) => line.includes("is still running"))).toEqual([])
  setDevWarnings(undefined)
})

test("devSlowWarning false turns the warning off in dev", async () => {
  const off = start([slowPage], { dev: true, devSlowWarning: false })
  await html(await off.get("/slow"))
  await Bun.sleep(40)
  expect(off.lines.filter((line) => line.includes("is still running"))).toEqual([])
})

test("a parent that rendered no Outlet logs one line per pair however often the child is requested; one that rendered it logs none", async () => {
  const missing = start([nested("omiss")], { dev: true })
  await html(await missing.get("/omiss/child"))
  await html(await missing.get("/omiss/child"))
  expect(missing.lines.filter((line) => line.includes("rendered no Outlet"))).toEqual([
    "[hamur] " + diagnostic("HAMUR_W1238", `Route "omiss" rendered no Outlet; "omiss-child" is not shown`),
  ])

  const shown = start([nested("oshown")], { dev: true }, async (ctx) => {
    for (const entry of ctx.tree.components) noteOutlet(entry.id)
    return { body: "<p>page</p>" }
  })
  await html(await shown.get("/oshown/child"))
  expect(shown.lines.filter((line) => line.includes("rendered no Outlet"))).toEqual([])

  const production = start([nested("oprod")], {})
  await html(await production.get("/oprod/child"))
  expect(production.lines.filter((line) => line.includes("rendered no Outlet"))).toEqual([])
})

describe("reads", () => {
  const slow = (id: string) => {
    const fn = defineHandler({ method: "GET", handler: async () => (await Bun.sleep(90), id) } as never)
    nameServerFunction(fn, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
    return async () => fn
  }
  const [post, late, nav] = [slow("slow-post"), slow("slow-late"), slow("slow-nav")]
  const loadStock = async () => (await Bun.sleep(90), "stock")
  const page: LazyRoute = {
    name: "posts-id",
    path: "/posts/:id",
    children: [],
    component: async () => ({ default: "post", reads: { stock: { fn: loadStock } } }) as never,
    reads: {
      post: { h: "slow-post" },
      again: { h: "slow-post" },
      stock: { code: true },
      late: { h: "slow-late", lazy: true },
    },
    readHandlers: { post, again: post, late },
  }
  const layout = Object.assign(async () => ({ default: "layout" }), {
    reads: { nav: { h: "slow-nav" } },
    readHandlers: { nav },
  }) as unknown as LayoutLoader
  const visit = async (options: Partial<AppHandlerOptions>) => {
    const { get, lines } = start([page], { layouts: { default: layout }, ...options })
    const response = await get("/posts/7")
    expect(response.status).toBe(200)
    await html(response)
    await Bun.sleep(120)
    return lines.filter((line) => line.includes("is still running"))
  }
  afterEach(() => setDevWarnings(undefined))

  test("each run still running after devSlowWarning logs one line: a layout's, a lazy one's and a function of app/'s too", async () => {
    const line = (read: string) =>
      "[hamur] " + diagnostic("HAMUR_W1239", `read ${read} is still running after 0.02 s (/posts/7)`)
    expect((await visit({ dev: true, devSlowWarning: 20 })).toSorted()).toEqual(
      ["late of posts-id", "nav of layout:default", "post of posts-id", "stock of posts-id"].map(line),
    )
  })

  test("devSlowWarning false and a production handler log none", async () => {
    expect(await visit({ dev: true, devSlowWarning: false })).toEqual([])
    setDevWarnings(undefined)
    expect(await visit({ devSlowWarning: 20 })).toEqual([])
  })
})
