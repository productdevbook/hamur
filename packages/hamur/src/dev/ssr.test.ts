import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { taskRootId } from "../build/tasks.ts"
import { cloudflareKV } from "../storage/index.ts"
import { createSsrWorkers, devtoolsPush } from "./ssr.ts"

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
