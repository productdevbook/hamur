import { afterEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import * as kit from "../kit/index.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { RequestStore } from "../server/context.ts"
import { emitAppEvent } from "../server/app-events.ts"
import { readEventNames, readListener } from "../scan/events.ts"
import { readTaskDescription } from "../scan/tasks.ts"
import { createContext } from "./context.ts"
import { tasksModule } from "./tasks.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = `export default () => "page";`
const EVENTS = `import { defineAppEvents } from "hamur/server";\nexport default defineAppEvents({ "user.registered": schema, 'order.paid': schema });\n`
const listener = (body: string) =>
  `import { defineListener } from "hamur/server";\nexport default defineListener({ ${body} run: () => 1 });\n`

async function context(files: Record<string, string>) {
  const app = await createApp({ "app/pages/index.ts": PAGE, ...files })
  apps.push(app)
  return { app, run: () => createContext({ rootDir: app.root }) }
}

const SCHEMA = (accepts = "true") =>
  `const schema = { "~standard": { version: 1, vendor: "test", validate: (value) => (${accepts} ? { value } : { issues: [{ message: "refused" }] }) } };\n`
const moduleEvents = (names: string[], accepts?: string) =>
  `import { defineAppEvents } from "hamur/server";\n${SCHEMA(accepts)}export default defineAppEvents({ ${names.map((name) => `"${name}": schema`).join(", ")} });\n`
const eventsModule = (name: string, file: string) =>
  kit.defineModule({ meta: { name }, setup: () => kit.addAppEvents(file) })()

async function withModules(
  files: Record<string, string>,
  modules: Array<[name: string, file: string]>,
  config?: string,
) {
  const app = await createApp({ "app/pages/index.ts": PAGE, ...files }, config)
  apps.push(app)
  return {
    app,
    run: () =>
      createContext({
        rootDir: app.root,
        overrides: { use: modules.map(([name, file]) => eventsModule(name, join(app.root, file))) },
      }),
  }
}

const until = async (done: () => boolean) => {
  for (let left = 2_000; left > 0 && !done(); left--) await Bun.sleep(1)
}
const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

test("events.ts and listeners are read at createContext; a queued listener is the task listener:<name>, and #hamur/tasks registers the events", async () => {
  const { app, run } = await context({
    "server/events.ts": EVENTS,
    "server/listeners/send-welcome.ts": listener(`on: "user.registered", queue: true,`),
    "server/listeners/audit/row.ts": listener(`on: 'order.paid',`),
  })
  const hamur = await run()
  expect(hamur.appEvents.files).toEqual([
    { file: join(app.root, "server/events.ts"), names: ["user.registered", "order.paid"] },
  ])
  expect(hamur.appEvents.listeners).toEqual([
    { name: "audit:row", file: join(app.root, "server/listeners/audit/row.ts"), on: "order.paid", queue: false },
    {
      name: "send-welcome",
      file: join(app.root, "server/listeners/send-welcome.ts"),
      on: "user.registered",
      queue: true,
    },
  ])
  expect(hamur.tasks).toEqual([
    {
      name: "listener:send-welcome",
      file: join(app.root, "server/listeners/send-welcome.ts"),
      listener: "user.registered",
    },
  ])
  const module = tasksModule(hamur, "server")
  expect(module).toContain(`events: [() => import(${JSON.stringify(join(app.root, "server/events.ts"))})]`)
  expect(module).toContain(`{ name: "audit:row", on: "order.paid", queue: false, load:`)
  expect(module).toContain(`{ name: "listener:send-welcome", load: () => import(`)
  expect(module).toContain("listenerTask(module.default)")
  expect(tasksModule(hamur, "client")).toBe("export default [];\n")
})

test("typegen writes HamurAppEvents from events.ts and the payload type of each queued listener task", async () => {
  const { app, run } = await context({
    "server/events.ts": EVENTS,
    "server/listeners/send-welcome.ts": listener(`on: "user.registered", queue: true,`),
  })
  await run()
  expect(await Bun.file(join(app.root, ".hamur/types/app-events.d.ts")).text()).toBe(
    [
      `import type { AppEventInputs, AppEventPayloads } from "hamur/server";`,
      `declare module "hamur/server" {`,
      `  interface HamurAppEvents extends AppEventPayloads<typeof import("../../server/events").default> {}`,
      `  interface HamurAppEventInputs extends AppEventInputs<typeof import("../../server/events").default> {}`,
      "}",
      "",
    ].join("\n"),
  )
  expect(await Bun.file(join(app.root, ".hamur/types/tasks.d.ts")).text()).toBe(
    [
      `import type { AppEventPayload, TaskTypes } from "hamur/server";`,
      `declare module "hamur/server" {`,
      "  interface HamurTasks {",
      `    "listener:send-welcome": { payload: AppEventPayload<"user.registered">; result: unknown };`,
      "  }",
      "}",
      "",
    ].join("\n"),
  )
})

test("event names and listener options are read beside comments", () => {
  expect(
    readEventNames(
      `export default defineAppEvents({ "user.registered" /* x */: a, ["user.left"]: b, ping // note\n })`,
      "server/events.ts",
    ),
  ).toEqual(["user.registered", "user.left", "ping"])
  const listener = `export default defineListener({ /* a */ on /* b */: "user.left", queue /* c */: true, run() {} })`
  expect(readListener(listener, "server/listeners/a.ts")).toEqual({ on: "user.left", queue: true })
  const before = `export default defineListener({ on: /* note */ "user.left" /* after */, run() {} })`
  expect(readListener(before, "server/listeners/a.ts").on).toBe("user.left")
  const task = `export default defineTask({ description: /* note */ "Prunes", run() {} })`
  expect(readTaskDescription(task, "server/tasks/a.ts")).toBe("Prunes")
})

test("every app events file error has its message", async () => {
  const cases: Array<[Record<string, string>, string]> = [
    [
      { "server/events.ts": `export const events = {};` },
      "server/events.ts must default-export defineAppEvents({ ... })",
    ],
    [
      {
        "server/events.ts": `import { defineAppEvents } from "hamur/server";\nexport default defineAppEvents({ ...others });`,
      },
      "server/events.ts: HAMUR_E1249 event names are written out (the build reads them)",
    ],
    [
      {
        "server/events.ts": `import { defineAppEvents } from "hamur/server";\nexport default defineAppEvents({ [name]: schema });`,
      },
      "server/events.ts: HAMUR_E1249 event names are written out (the build reads them)",
    ],
    [
      {
        "server/events.ts": `import { defineAppEvents } from "hamur/server";\nexport default defineAppEvents({ "User.Registered": schema });`,
      },
      'server/events.ts: HAMUR_E1250 "User.Registered" is not an app event name (lower case, dot-separated)',
    ],
    [
      {
        "server/events.ts": EVENTS,
        "server/listeners/send-welcome.ts": listener(`on: "user.registerd",`),
      },
      'server/listeners/send-welcome.ts: HAMUR_E1251 on "user.registerd" is not an app event (did you mean "user.registered"?)',
    ],
    [
      {
        "server/events.ts": EVENTS,
        "server/listeners/send-welcome.ts": `import { defineListener } from "hamur/server";\nconst on = "user.registered";\nexport default defineListener({ on, run: () => 1 });`,
      },
      "server/listeners/send-welcome.ts: HAMUR_E1252 the on of defineListener must be a string literal",
    ],
    [
      {
        "server/events.ts": EVENTS,
        "server/listeners/send-welcome.ts": listener(`on: "user.registered", queue: flag,`),
      },
      "server/listeners/send-welcome.ts: HAMUR_E1252 the queue of defineListener must be true or false",
    ],
    [
      { "server/events.ts": EVENTS, "server/listeners/send-welcome.ts": `export const x = 1;` },
      "server/listeners/send-welcome.ts must default-export defineListener({ ... })",
    ],
    [
      {
        "server/events.ts": EVENTS,
        "server/listeners/send-welcome.ts": listener(`on: "user.registered", queue: true,`),
        "server/tasks/listener/send-welcome.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });`,
      },
      'Task "listener:send-welcome" is defined twice: server/listeners/send-welcome.ts and server/tasks/listener/send-welcome.ts',
    ],
  ]
  for (const [files, message] of cases) {
    const { run } = await context(files)
    await expect(run()).rejects.toThrow(message)
  }
})

test("a module's addAppEvents file joins the app's after it: #hamur/tasks registers it, typegen writes it and an app listener names its event", async () => {
  const { app, run } = await withModules(
    {
      "server/events.ts": EVENTS,
      "modules/shop/events.ts": moduleEvents(["shop.shipped"]),
      "server/listeners/notify.ts": listener(`on: "shop.shipped",`),
    },
    [["@acme/shop", "modules/shop/events.ts"]],
  )
  const hamur = await run()
  expect(hamur.appEvents.files).toEqual([
    { file: join(app.root, "server/events.ts"), names: ["user.registered", "order.paid"] },
    { file: join(app.root, "modules/shop/events.ts"), names: ["shop.shipped"], module: "@acme/shop" },
  ])
  expect(hamur.appEvents.listeners).toEqual([
    { name: "notify", file: join(app.root, "server/listeners/notify.ts"), on: "shop.shipped", queue: false },
  ])
  expect(tasksModule(hamur, "server")).toContain(
    `events: [() => import(${JSON.stringify(join(app.root, "server/events.ts"))}), () => import(${JSON.stringify(join(app.root, "modules/shop/events.ts"))})]`,
  )
  expect(await Bun.file(join(app.root, ".hamur/types/app-events.d.ts")).text()).toBe(
    [
      `import type { AppEventInputs, AppEventPayloads } from "hamur/server";`,
      `declare module "hamur/server" {`,
      `  interface HamurAppEvents extends AppEventPayloads<typeof import("../../server/events").default>, AppEventPayloads<typeof import("../../modules/shop/events").default> {}`,
      `  interface HamurAppEventInputs extends AppEventInputs<typeof import("../../server/events").default>, AppEventInputs<typeof import("../../modules/shop/events").default> {}`,
      "}",
      "",
    ].join("\n"),
  )
})

test("a module's event emitted reaches a synchronous and a queued listener of the app", async () => {
  const seen = (kind: string) =>
    `import { defineListener } from "hamur/server";\nimport { seen } from "../../seen.ts";\nexport default defineListener({ on: "shop.shipped", ${kind === "queued" ? "queue: true, " : ""}run: (payload) => void seen.push(["${kind}", payload]) });\n`
  const { app, run } = await withModules(
    {
      "seen.ts": "export const seen = [];\n",
      "modules/shop/events.ts": moduleEvents(["shop.shipped"]),
      "server/listeners/now.ts": seen("sync"),
      "server/listeners/later.ts": seen("queued"),
    },
    [["@acme/shop", "modules/shop/events.ts"]],
  )
  const hamur = await run()
  expect(hamur.tasks.map(({ name, listener }) => [name, listener])).toEqual([["listener:later", "shop.shipped"]])
  const file = join(app.root, "tasks-module.ts")
  await app.write("tasks-module.ts", tasksModule(hamur, "server"))
  const { default: tasks } = await import(file)
  createAppHandler({
    routes: [] as LazyRoute[],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    writeLine: () => {},
    tasks,
  })
  const { seen: runs } = (await import(join(app.root, "seen.ts"))) as { seen: unknown[] }
  await emitAppEvent("shop.shipped" as never, { orderId: "o1" } as never)
  expect(runs).toEqual([["sync", { orderId: "o1" }]])
  await until(() => runs.length > 1)
  expect(runs).toEqual([
    ["sync", { orderId: "o1" }],
    ["queued", { orderId: "o1" }],
  ])
})

test("a layer's repeated name still loses to the app's, beside a module's events", async () => {
  const layer = `import base from "./layers/base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`
  const { app, run } = await withModules(
    {
      "server/events.ts": moduleEvents(["user.registered"], "value.userId === 'app'"),
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/server/events.ts": moduleEvents(["user.registered"], "value.userId === 'layer'"),
      "modules/shop/events.ts": moduleEvents(["shop.shipped"]),
    },
    [["@acme/shop", "modules/shop/events.ts"]],
    layer,
  )
  const hamur = await run()
  expect(hamur.appEvents.files.map(({ file }) => file)).toEqual([
    join(app.root, "server/events.ts"),
    join(app.root, "layers/base/server/events.ts"),
    join(app.root, "modules/shop/events.ts"),
  ])
  await app.write("tasks-module.ts", tasksModule(hamur, "server"))
  await import(join(app.root, "tasks-module.ts"))
  await emitAppEvent("user.registered" as never, { userId: "app" } as never)
  await expect(emitAppEvent("user.registered" as never, { userId: "layer" } as never)).rejects.toThrow(
    'emitAppEvent("user.registered"): the payload is refused by its schema: refused',
  )
})

test("every error of a module's app events has its message", async () => {
  const cases: Array<[Record<string, string>, Array<[string, string]>, string | ((root: string) => string)]> = [
    [
      {},
      [["@acme/shop", "modules/shop/events.ts"]],
      (root) => `${join(root, "modules/shop/events.ts")}: HAMUR_E1489 addAppEvents() names a file that does not exist`,
    ],
    [
      { "modules/shop/events.ts": "export default {};\n" },
      [["@acme/shop", "modules/shop/events.ts"]],
      "modules/shop/events.ts must default-export defineAppEvents({ ... })",
    ],
    [
      { "modules/shop/events.ts": moduleEvents(["Shop.Shipped"]) },
      [["@acme/shop", "modules/shop/events.ts"]],
      'modules/shop/events.ts: HAMUR_E1250 "Shop.Shipped" is not an app event name (lower case, dot-separated)',
    ],
    [
      { "server/events.ts": moduleEvents(["shop.shipped"]), "modules/shop/events.ts": moduleEvents(["shop.shipped"]) },
      [["@acme/shop", "modules/shop/events.ts"]],
      'server/events.ts: HAMUR_E1490 app event "shop.shipped" is declared by the module "@acme/shop" (modules/shop/events.ts) already; the events of a module are declared once',
    ],
    [
      {
        "modules/shop/events.ts": moduleEvents(["shop.shipped"]),
        "modules/mail/events.ts": moduleEvents(["mail.sent", "shop.shipped"]),
      },
      [
        ["@acme/shop", "modules/shop/events.ts"],
        ["@acme/mail", "modules/mail/events.ts"],
      ],
      'modules/mail/events.ts: HAMUR_E1490 app event "shop.shipped" is declared by the module "@acme/shop" (modules/shop/events.ts) already; the events of a module are declared once',
    ],
  ]
  for (const [files, modules, message] of cases) {
    const { app, run } = await withModules(files, modules)
    await expect(run()).rejects.toThrow(typeof message === "string" ? message : message(app.root))
  }
})

test("addAppEvents in a modules:done hook of a named module records that module, not hamur.config.ts", async () => {
  for (const register of ["setup", "hooks"] as const) {
    const app = await createApp({
      "app/pages/index.ts": PAGE,
      "server/events.ts": moduleEvents(["shop.shipped"]),
      "modules/shop/events.ts": moduleEvents(["shop.shipped"]),
    })
    apps.push(app)
    const add = () => kit.addAppEvents(join(app.root, "modules/shop/events.ts"))
    const shop = kit.defineModule(
      register === "setup"
        ? { meta: { name: "@acme/shop" }, setup: (_options, hamur) => void hamur.hooks.hook("modules:done", add) }
        : { meta: { name: "@acme/shop" }, hooks: { "modules:done": add } },
    )()
    await expect(createContext({ rootDir: app.root, overrides: { use: [shop] } }), register).rejects.toThrow(
      'server/events.ts: HAMUR_E1490 app event "shop.shipped" is declared by the module "@acme/shop" (modules/shop/events.ts) already',
    )
  }
})
