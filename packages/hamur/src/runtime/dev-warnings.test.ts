import { expect, test } from "bun:test"
import { noteOutlet } from "../adapter/outlet.ts"
import { setDevWarnings } from "../app/dev-warn.ts"
import { createAppHandler, type AppHandlerOptions, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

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
