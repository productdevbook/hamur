import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { RenderContext } from "../adapter/types.ts"
import { markIsland, renderIsland } from "../app/island.ts"
import { createContext, type Manifest } from "../build/context.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { taskRootId } from "../build/tasks.ts"
import { cloudflareKV } from "../storage/index.ts"
import { createGenerationWork, createSsrWorkers, devtoolsPush } from "./ssr.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const TASK = `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });\n`

test("hamur dev hands the SSR process the schedules only with devServer.tasks: true", async () => {
  const listenCall = async (tasks?: boolean) => {
    const app = await createApp({
      "app/pages/index.ts": `export default () => "page";`,
      "server/tasks/report.ts": TASK,
    })
    apps.push(app)
    const hamur = await createContext({
      rootDir: app.root,
      dev: true,
      overrides: {
        scheduledTasks: { "0 9 * * MON": "report" },
        ...(tasks === undefined ? {} : { devServer: { tasks } }),
      },
    })
    createSsrWorkers(hamur, join(app.root, ".hamur/dev"))
    const source = await hamur.vfs.source("#hamur/dev-server-entry", "server")
    return source.slice(source.indexOf("\nlisten(")).trim()
  }
  expect(await listenCall()).toEndWith("});")
  expect(await listenCall(false)).toEndWith("});")
  expect(await listenCall(true)).toEndWith(`}, [{"cron":"0 9 * * MON","schedule":"0 9 * * 1","tasks":["report"]}]);`)
})

test("the dev entry serves the task endpoints with x-hamur-root, hands listen tasks.runOnStart, and names a Workers binding a mount reads", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "page";`, "server/tasks/report.ts": TASK })
  apps.push(app)
  const hamur = await createContext({
    rootDir: app.root,
    dev: true,
    overrides: {
      scheduledTasks: { "0 9 * * MON": "report" },
      tasks: { runOnStart: ["report"] },
      storage: { cache: cloudflareKV({ binding: "CACHE" }) },
    },
  })
  createSsrWorkers(hamur, join(app.root, ".hamur/dev"))
  const source = await hamur.vfs.source("#hamur/dev-server-entry", "server")
  expect(source).toContain(
    `taskEndpoint: {"dev":{"root":"${taskRootId(app.root)}","scheduledTasks":[{"cron":"0 9 * * MON","tasks":["report"]}]}}`,
  )
  expect(source.trim()).toEndWith(`}, [], ["report"]);`)
  expect(source).toContain(
    `mountStorage("cache", storageDriver0({"binding":"CACHE"}, () => outsideWorker("storage \\"cache\\" uses the cloudflare-kv binding \\"CACHE\\"")));`,
  )
})

test("a devtools push is sent once by the serving generation; a retired one, a bad name or data that is not JSON sends nothing", () => {
  const push = { devtools: { event: "devtools:storage", data: { mount: "data", key: "a", op: "set" } } }
  expect(devtoolsPush(push, false)).toBe(
    '{"type":"custom","event":"devtools:storage","data":{"mount":"data","key":"a","op":"set"}}',
  )
  expect(devtoolsPush(push, true)).toBeUndefined()
  expect(devtoolsPush({ devtools: { event: "Bad Name", data: {} } }, false)).toBeUndefined()
  expect(devtoolsPush({ devtools: { event: "devtools:storage", data: 1n } }, false)).toBeUndefined()
})

test("a generation folder that cannot be removed is a debug line, and settled() waits for work tracked while it waits", async () => {
  const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  }
  const lines: string[] = []
  const removal = Promise.withResolvers<void>()
  const work = createGenerationWork(
    () => removal.promise,
    (line) => lines.push(line),
  )
  const removed = work.remove("/app/.hamur/dev/server/1")
  const build = Promise.withResolvers<void>()
  void work.track(build.promise)
  let settled = false
  const all = work.settled().then(() => (settled = true))

  removal.reject(Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" }))
  expect(await removed).toBeUndefined()
  expect(lines).toEqual(["Could not remove /app/.hamur/dev/server/1: EPERM: operation not permitted"])

  const late = Promise.withResolvers<void>()
  void work.track(late.promise)
  build.resolve()
  await flush()
  expect(settled).toBe(false)

  late.reject(new Error("build failed"))
  await all
  expect(settled).toBe(true)
})

test("the dev entry registers the route paths that matchRoute and resolveRoute read, as the production entry does", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/about.ts": `export default () => "about";`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  createSsrWorkers(hamur, join(app.root, ".hamur/dev"))
  const source = await hamur.vfs.source("#hamur/dev-server-entry", "server")
  expect(source).toContain(`import "#hamur/route-paths";`)
  const paths = await hamur.vfs.source("#hamur/route-paths", "server")
  expect(paths).toContain(`"name":"about","path":"/about"`)
})

test("the dev entry gets the pages with entries once one has dynamicParams = false, and the browser's record is marked", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/[shop].ts": `import { listShops } from "#server";\nexport const entries = listShops;\nexport default () => "shop";`,
    "app/pages/[shop]/[item].ts": `export const entries = [{ item: "1" }];\nexport const meta = { dynamicParams: false };\nexport default () => "item";`,
    "server/shops.ts": `import { defineHandler } from "hamur/server";\nexport const listShops = defineHandler({ method: "GET", handler: () => [{ shop: "x" }] });`,
    "server/index.ts": `export { listShops } from "./shops.ts";\n`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  createSsrWorkers(hamur, join(app.root, ".hamur/dev"))
  const source = await hamur.vfs.source("#hamur/dev-server-entry", "server")
  expect(JSON.parse(/fixedRoutes: (\[.*\]),?$/m.exec(source)![1]!)).toEqual([
    { name: "shop", path: "/:shop", file: "app/pages/[shop].ts", readNames: [] },
    {
      name: "shop-item",
      path: "/:shop/:item",
      file: "app/pages/[shop]/[item].ts",
      readNames: [],
      list: [{ item: "1" }],
      fixed: true,
      above: "shop",
    },
  ])
  expect(await hamur.vfs.source("#hamur/routes", "client")).toContain("fixedParams: true")

  const production = await createContext({ rootDir: app.root, dev: false })
  createSsrWorkers(production, join(app.root, ".hamur/task"))
  expect(await production.vfs.source("#hamur/dev-server-entry", "server")).toContain("fixedRoutes: [")
  expect(await production.vfs.source("#hamur/fixed-params", "server")).toContain("__HAMUR_FIXED_PARAMS__")
})

test("a fully hydrated page renders an island of a library folder with the manifest the dev entry gives the handler", async () => {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  createSsrWorkers(hamur, join(app.root, ".hamur/dev"))
  const manifestOf = async (): Promise<Manifest | undefined> => {
    const found = /^\s*manifest: (\{.*\}),?$/m.exec(await hamur.vfs.source("#hamur/dev-server-entry", "server"))
    return found ? (JSON.parse(found[1]!) as Manifest) : undefined
  }
  expect(await manifestOf()).toBeUndefined()

  const file = join(app.root, "app/islands/vue/Counter.vue")
  hamur.islands = [{ name: "vue/Counter", key: "islands/vue/Counter", file, library: "vue" }]
  const manifest = await manifestOf()
  const Counter = markIsland(() => "", "islands/vue/Counter", "vue", {
    renderComponent: async () => ({ html: "<b>Vue 1</b>" }),
  })
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "home" }) }],
    adapter: {
      renderComponent: async () => ({ html: "" }),
      render: async (ctx: RenderContext) => ({
        body: `<main>${await renderIsland(ctx.app, ":r0:", Counter, { start: 1 }).html}</main>`,
      }),
    },
    adapterName: "react",
    rootId: "r",
    dev: true,
    ...(manifest ? { manifest } : {}),
  })
  const answer = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(answer.status).toBe(200)
  expect(await answer.text()).toContain("<main><b>Vue 1</b></main>")
})
