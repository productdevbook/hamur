import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { readEventNames, readListener } from "../scan/events.ts"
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
      `import type { AppEventPayloads } from "hamur/server";`,
      `declare module "hamur/server" {`,
      `  interface HamurAppEvents extends AppEventPayloads<typeof import("../../server/events").default> {}`,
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
