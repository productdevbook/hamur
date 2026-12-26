import { afterEach, expect, jest, spyOn, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { LazyRoute } from "../app/routes.ts"
import { isHamurError } from "../app/error.ts"
import type { LogRecord } from "../log/index.ts"
import { defineHandler, nameServerFunction } from "../runtime/function.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import { setEnvValues } from "../runtime/env.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"
import { useEvent, type RequestStore } from "./context.ts"
import type { HamurEvent } from "./event.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import {
  attemptQueued,
  defineTask,
  enqueue,
  jsonHolds,
  outsideWorker,
  runOnStart,
  runScheduled,
  runTask,
  cancelTaskRun,
  setQueueSender,
  settleTask,
  startTask,
  watchEnqueued,
  watchTaskRuns,
  type QueueMessage,
  type Task,
  type TaskContext,
  type TaskEntry,
  type TaskRunRecord,
} from "./task.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { loadPrerenderServer, settlePrerenderRuns } from "../shared/prerender.ts"
import { createError } from "../app/error.ts"
import { createStorage } from "./storage/index.ts"
import { cloudflareKvDriver } from "./storage/drivers/cloudflare-kv.ts"

const base = {
  routes: [] as LazyRoute[],
  adapter: { render: async () => ({ body: "" }) },
  rootId: "r",
  asyncContext: () => new AsyncLocalStorage<RequestStore>(),
  writeLine: () => {},
} satisfies Partial<AppHandlerOptions>
const entry = (name: string, task: Task<any, any>): TaskEntry => ({ name, load: async () => ({ default: task }) })
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 5))
const caught = (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: Error) => error,
  )

function app(tasks: TaskEntry[], options: Partial<AppHandlerOptions> = {}) {
  return createAppHandler({ ...base, tasks, ...options })
}

test("runTask resolves to what run returns, and an unknown name rejects with 404", async () => {
  app([entry("echo", defineTask({ run: (payload: { a: number }) => payload }))])
  expect(await runTask("echo", { a: 1 })).toEqual({ a: 1 })
  const error = await caught(runTask("ech"))
  expect(isHamurError(error) && [error.status, error.message]).toEqual([404, 'Task "ech" not found'])
})

test("a call while a run of the same name and payload is pending joins it; another payload runs again", async () => {
  const runs: unknown[] = []
  app([
    entry(
      "count",
      defineTask({
        run: async (payload: { a: number }) => (runs.push(payload), await tick(), { run: runs.length, a: payload.a }),
      }),
    ),
  ])
  const same = await Promise.all([runTask("count", { a: 1 }), runTask("count", { a: 1 })])
  expect(same).toEqual([
    { run: 1, a: 1 },
    { run: 1, a: 1 },
  ])
  expect(same[0]).toBe(same[1])
  const other = (await Promise.all([runTask("count", { a: 1 }), runTask("count", { a: 2 })])) as Array<{ a: number }>
  expect(runs).toEqual([{ a: 1 }, { a: 1 }, { a: 2 }])
  expect(other.map(({ a }) => a)).toEqual([1, 2])
  expect(await runTask("count", { a: 1 })).toEqual({ run: 4, a: 1 })
})

test("a throwing run rejects every joined caller with its error and is not joined after it settled", async () => {
  let calls = 0
  const boom = new Error("boom")
  app([
    entry("flaky", defineTask({ run: async () => (calls++, await tick(), calls === 1 ? Promise.reject(boom) : "ok") })),
  ])
  let retried: Promise<unknown> | undefined
  const first = runTask("flaky").catch((error) => ((retried = runTask("flaky")), Promise.reject(error)))
  const second = runTask("flaky")
  expect(await caught(first)).toBe(boom)
  expect(await caught(second)).toBe(boom)
  expect(await retried).toBe("ok")
  expect(calls).toBe(2)
})

test("input validates the payload before run; a refusal rejects with 400 Validation failed and its issues", async () => {
  const seen: unknown[] = []
  const count: StandardSchemaV1<{ count: number } | undefined, { count: number }> = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) =>
        value === undefined
          ? { value: { count: 10 } }
          : typeof (value as { count?: unknown }).count === "number"
            ? { value: value as { count: number } }
            : { issues: [{ message: "count must be a number" }] },
    },
  }
  app([entry("seed", defineTask({ input: count, run: (payload) => (seen.push(payload), payload.count) }))])
  expect(await runTask("seed")).toBe(10)
  expect(await runTask("seed", { count: 3 })).toBe(3)
  const error = await caught(runTask("seed", { count: "3" } as never))
  expect(isHamurError(error) && [error.status, error.message, error.data]).toEqual([
    400,
    "Validation failed",
    { issues: [{ message: "count must be a number" }] },
  ])
  expect(seen).toEqual([{ count: 10 }, { count: 3 }])
})

test("defineTask refuses a key it does not take", () => {
  expect(() => defineTask({ meta: {}, run: () => {} } as never)).toThrow(
    diagnostic("HAMUR_E2408", 'defineTask has no "meta"; it takes description, input, run'),
  )
})

test("runTask awaits the server plugins before run", async () => {
  let opened = false
  app([entry("pool", defineTask({ run: () => opened }))], {
    serverRoot: rootPlugins([{ load: async () => ({ default: async () => (await tick(), (opened = true)) }) }]),
  })
  expect(await runTask("pool")).toBe(true)
})

test("run executes outside the request: useEvent() and an in-process handler call throw the task's messages", async () => {
  const getPost = defineHandler({ handler: () => "post" })
  nameServerFunction(getPost, { id: "p1", label: "posts.ts#getPost", url: "/_hamur/fn/p1" })
  const handler = app(
    [
      entry("db:seed", defineTask({ run: () => useEvent() })),
      entry("report", defineTask({ run: () => (getPost as unknown as () => Promise<unknown>)() })),
    ],
    {
      serverRoutes: rawRoutes([
        {
          name: "seed",
          path: "/seed",
          handler: async () => ({ default: async () => String(((await caught(runTask("db:seed"))) as Error).message) }),
        },
        {
          name: "report",
          path: "/report",
          handler: async () => ({
            default: async () => {
              const error = (await caught(runTask("report"))) as Error
              return `${error.constructor.name}: ${error.message}`
            },
          }),
        },
      ]),
    },
  )
  expect(await (await handler.fetch(new Request("http://localhost/seed"))).text()).toBe(
    diagnostic("HAMUR_E2455", 'useEvent() was called in task "db:seed", which runs outside a request'),
  )
  expect(await (await handler.fetch(new Request("http://localhost/report"))).text()).toBe(
    `DiagnosticError: ${diagnostic("HAMUR_E2097", 'posts.ts#getPost was called in task "report", which runs outside a request; move the shared code into a function both import')}`,
  )
  expect(((await caught(runTask("db:seed"))) as Error).message).toBe(
    diagnostic("HAMUR_E2455", 'useEvent() was called in task "db:seed", which runs outside a request'),
  )
})

test("ctx carries the name and a logger bound to it; waitUntil is the calling event's inside a request", async () => {
  const records: LogRecord[] = []
  const waited: Promise<unknown>[] = []
  let ctx: TaskContext | undefined
  const handler = app(
    [
      entry(
        "report",
        defineTask({
          run: (_: undefined, given) => (
            (ctx = given),
            given.log.info("ran"),
            given.waitUntil(Promise.resolve("later")),
            "ok"
          ),
        }),
      ),
    ],
    {
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => void server.addLogSink({ write: (record) => void records.push(record) }),
          }),
        },
      ]),
      serverRoutes: rawRoutes([
        { name: "r", path: "/r", handler: async () => ({ default: async () => runTask("report") }) },
      ]),
    },
  )
  const before = waited.length
  expect(
    await (
      await handler.fetch(new Request("http://localhost/r"), { waitUntil: (promise) => void waited.push(promise) })
    ).text(),
  ).toBe("ok")
  expect(waited.length).toBeGreaterThan(before)
  expect(ctx?.name).toBe("report")
  expect(ctx?.signal.aborted).toBe(false)
  expect(records.find((record) => record.msg === "ran")?.bindings).toMatchObject({ task: "report" })
})

test("outside a request waitUntil is the process's list, which close awaits after aborting ctx.signal", async () => {
  let release!: () => void
  let done = false
  let ctx: TaskContext | undefined
  const handler = app([
    entry(
      "bg",
      defineTask({
        run(_: undefined, given) {
          ctx = given
          given.waitUntil(new Promise<void>((resolve) => (release = resolve)).then(() => void (done = true)))
          return "ok"
        },
      }),
    ),
  ])
  expect(await runTask("bg")).toBe("ok")
  const closed = handler.close()
  await tick()
  expect(ctx!.signal.aborted).toBe(true)
  expect(done).toBe(false)
  release()
  await closed
  expect(done).toBe(true)
})

test("a run nobody awaits that fails is logged with { task, trigger } and passed to task:error, not to error", async () => {
  const records: LogRecord[] = []
  const hooked: unknown[] = []
  const errors: unknown[] = []
  const boom = new Error("vacuum failed")
  app([entry("db:vacuum", defineTask({ run: () => Promise.reject(boom) }))], {
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: (server) => {
            server.addLogSink({ write: (record) => void records.push(record) })
            server.hooks.hook("task:error", (error, info) => void hooked.push([error, info]))
            server.hooks.hook("error", (error: unknown, _event: HamurEvent) => void errors.push(error))
          },
        }),
      },
    ]),
  })
  await startTask("db:vacuum", undefined, { trigger: "schedule", scheduledTime: 1_700_000_000_000, cron: "@daily" })
  expect(hooked).toEqual([[boom, { name: "db:vacuum", trigger: "schedule", scheduledTime: 1_700_000_000_000 }]])
  expect(errors).toEqual([])
  const record = records.find((entry) => entry.level === "error")
  expect([record?.msg, record?.fields]).toEqual(["vacuum failed", { task: "db:vacuum", trigger: "schedule" }])
})

test("inside a request whose platform gives no waitUntil (bun, node), ctx.waitUntil joins the process list that close awaits", async () => {
  let release!: () => void
  let done = false
  const handler = app(
    [
      entry(
        "bg",
        defineTask({
          run(_: undefined, given) {
            given.waitUntil(new Promise<void>((resolve) => (release = resolve)).then(() => void (done = true)))
            return "ok"
          },
        }),
      ),
    ],
    {
      serverRoutes: rawRoutes([
        { name: "r", path: "/r", handler: async () => ({ default: async () => runTask("bg") }) },
      ]),
    },
  )
  expect(await (await handler.fetch(new Request("http://localhost/r"))).text()).toBe("ok")
  let closed = false
  const closing = handler.close().then(() => void (closed = true))
  await tick()
  expect([done, closed]).toEqual([false, false])
  release()
  await closing
  expect(done).toBe(true)
})

test("a server plugin that calls runTask gets the plugin error at once, and the server still starts", async () => {
  const seen: string[] = []
  const handler = app([entry("db:migrate", defineTask({ run: () => "migrated" }))], {
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: async () =>
            void seen.push(await runTask("db:migrate").then(String, (error: Error) => error.message)),
        }),
      },
    ]),
    serverRoutes: rawRoutes([
      { name: "r", path: "/r", handler: async () => ({ default: async () => runTask("db:migrate") }) },
    ]),
  })
  expect(await (await handler.fetch(new Request("http://localhost/r"))).text()).toBe("migrated")
  expect(seen).toEqual([
    'runTask("db:migrate") was called in a server plugin; a task runs after every plugin, so a plugin that awaits it never finishes. List the task in tasks.runOnStart, or call runTask from a hook',
  ])
})

test("two triggers that join one failing run report it once: one log record, one task:error", async () => {
  const records: LogRecord[] = []
  const hooked: unknown[] = []
  app(
    [entry("db:vacuum", defineTask({ run: async () => (await tick(), Promise.reject(new Error("vacuum failed"))) }))],
    {
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => {
              server.addLogSink({ write: (record) => void records.push(record) })
              server.hooks.hook("task:error", (_error, info) => void hooked.push(info))
            },
          }),
        },
      ]),
    },
  )
  await Promise.all([
    startTask("db:vacuum", undefined, { trigger: "schedule" }),
    startTask("db:vacuum", undefined, { trigger: "schedule" }),
  ])
  expect(hooked).toEqual([{ name: "db:vacuum", trigger: "schedule" }])
  expect(records.filter((record) => record.level === "error").length).toBe(1)
})

test("a run that calls its own task with its own payload, directly or through another task, starts a fresh run instead of joining itself", async () => {
  const runs: string[] = []
  const count = (name: string) => runs.filter((run) => run === name).length
  app([
    entry(
      "self",
      defineTask({
        run: async (payload: { depth: number }): Promise<unknown> => (
          runs.push("self"),
          count("self") === 1 ? runTask("self", payload) : "self done"
        ),
      }),
    ),
    entry(
      "a",
      defineTask({
        run: async (payload: { n: number }): Promise<unknown> => (
          runs.push("a"),
          count("a") === 1 ? runTask("b", payload) : "a done"
        ),
      }),
    ),
    entry(
      "b",
      defineTask({ run: async (payload: { n: number }): Promise<unknown> => (runs.push("b"), runTask("a", payload)) }),
    ),
  ])
  expect(await runTask("self", { depth: 1 })).toBe("self done")
  expect(await runTask("a", { n: 1 })).toBe("a done")
  expect(runs).toEqual(["self", "self", "a", "b", "a"])
})

test("a nested task never waits on itself with request context off or unavailable", async () => {
  const script = `
    import { AsyncLocalStorage } from "node:async_hooks"
    import { createAppHandler } from ${JSON.stringify(import.meta.resolve("../runtime/handler.ts"))}
    import { runTask } from ${JSON.stringify(import.meta.resolve("./task.ts"))}
    for (const asyncContext of [() => new AsyncLocalStorage(), undefined]) {
      let runs = 0
      const run = async () => {
        await Promise.resolve()
        return ++runs === 1 ? runTask("nested", 1) : runs
      }
      createAppHandler({
        routes: [], adapter: { render: async () => ({ body: "" }) }, rootId: "r",
        server: { asyncContext: false }, asyncContext,
        tasks: [{ name: "nested", load: async () => ({ default: { run } }) }],
      })
      const outer = runTask("nested", 1)
      if (asyncContext && outer !== runTask("nested", 1)) throw new Error("Independent callers did not join")
      if (await outer !== 2) throw new Error("Missing nested run")
    }
    process.stdout.write("done")
  `
  const child = Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "inherit" })
  expect(await child.exited).toBe(0)
  expect(await new Response(child.stdout).text()).toBe("done")
})

test("the payload is copied at the call, so changing the object afterwards changes neither the run nor its key", async () => {
  const seen: unknown[] = []
  app([
    entry("copy", defineTask({ run: async (payload: { i: number }) => (await tick(), seen.push(payload), payload.i) })),
  ])
  const payload = { i: 1 }
  const first = runTask("copy", payload)
  payload.i = 2
  const second = runTask("copy", payload)
  expect(await Promise.all([first, second])).toEqual([1, 2])
  expect(seen).toEqual([{ i: 1 }, { i: 2 }])
})

test("two schedules of one task firing in the same minute give two runs, each with its own ctx.cron; one schedule's calls still join", async () => {
  const seen: unknown[] = []
  app([entry("report", defineTask({ run: async (_: undefined, ctx) => (seen.push(ctx.cron), await tick()) }))])
  const time = Date.UTC(2026, 10, 2, 10)
  await Promise.all([runScheduled("@hourly", ["report"], time), runScheduled("*/15 * * * *", ["report"], time)])
  expect(seen.sort()).toEqual(["*/15 * * * *", "@hourly"])
  seen.length = 0
  await Promise.all([
    startTask("report", undefined, { trigger: "schedule", cron: "@hourly" }),
    startTask("report", undefined, { trigger: "schedule", cron: "@hourly" }),
  ])
  expect(seen).toEqual(["@hourly"])
})

test("a scheduled time runs its tasks in list order with payload undefined, ctx.scheduledTime and ctx.cron; a failure reaches task:error, the next task still runs, and close awaits the run", async () => {
  const seen: unknown[] = []
  const hooked: unknown[] = []
  let release!: () => void
  const boom = new Error("warm failed")
  const handler = app(
    [
      entry(
        "cache:warm",
        defineTask({
          run: async (payload: undefined, ctx) => (
            seen.push(["cache:warm", payload, ctx.scheduledTime, ctx.cron]),
            await tick(),
            Promise.reject(boom)
          ),
        }),
      ),
      entry(
        "report",
        defineTask({
          run: (payload: undefined, ctx) => (
            seen.push(["report", payload, ctx.scheduledTime, ctx.cron]),
            new Promise<void>((resolve) => (release = resolve))
          ),
        }),
      ),
    ],
    {
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => void server.hooks.hook("task:error", (error, info) => void hooked.push([error, info])),
          }),
        },
      ]),
    },
  )
  const time = Date.UTC(2026, 10, 2, 9)
  const run = runScheduled("0 9 * * MON", ["cache:warm", "report"], time)
  await tick()
  expect(seen).toEqual([["cache:warm", undefined, time, "0 9 * * MON"]])
  await tick()
  await tick()
  expect(seen).toEqual([
    ["cache:warm", undefined, time, "0 9 * * MON"],
    ["report", undefined, time, "0 9 * * MON"],
  ])
  expect(hooked).toEqual([[boom, { name: "cache:warm", trigger: "schedule", scheduledTime: time }]])
  let closed = false
  const closing = handler.close().then(() => void (closed = true))
  await tick()
  expect(closed).toBe(false)
  release()
  await closing
  expect(await run).toBeUndefined()
})

const TOKEN = "t".repeat(32)
const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
const messageOf = async (response: Response) => [
  response.status,
  ((await response.json()) as { message: string }).message,
]

test("runOnStart runs its tasks in order with payload undefined; a failure is logged with trigger start, reaches task:error, and the next task runs", async () => {
  const seen: unknown[] = []
  const hooked: unknown[] = []
  const records: LogRecord[] = []
  const boom = new Error("seed failed")
  app(
    [
      entry(
        "db:seed",
        defineTask({
          run: async (payload: undefined) => (seen.push(["db:seed", payload]), await tick(), Promise.reject(boom)),
        }),
      ),
      entry("report", defineTask({ run: (payload: undefined) => void seen.push(["report", payload]) })),
    ],
    {
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => {
              server.addLogSink({ write: (record) => void records.push(record) })
              server.hooks.hook("task:error", (error, info) => void hooked.push([error, info]))
            },
          }),
        },
      ]),
    },
  )
  expect(await runOnStart(["db:seed", "report"])).toBeUndefined()
  expect(seen).toEqual([
    ["db:seed", undefined],
    ["report", undefined],
  ])
  expect(hooked).toEqual([[boom, { name: "db:seed", trigger: "start" }]])
  const record = records.find((entry) => entry.level === "error")
  expect([record?.msg, record?.fields]).toEqual(["seed failed", { task: "db:seed", trigger: "start" }])
})

test("under hamur dev, GET <baseURL>_hamur/tasks lists the tasks and schedules with x-hamur-root, and POST runs one, answered in the serializer's text", async () => {
  const handler = app(
    [
      {
        name: "db:seed",
        description: "Insert demo rows",
        load: async () => ({
          default: defineTask({ run: (payload: { count: number }) => ({ inserted: payload.count }) }),
        }),
      },
      entry("map", defineTask({ run: () => new Map([[1, 2n]]) })),
      entry("fail", defineTask({ run: () => Promise.reject(new Error("boom")) })),
    ],
    {
      baseURL: "/app/",
      dev: true,
      taskEndpoint: { dev: { root: "0123456789abcdef", scheduledTasks: [{ cron: "@daily", tasks: ["db:seed"] }] } },
    },
  )
  const list = await handler.fetch(new Request("http://localhost/app/_hamur/tasks"))
  expect(list.headers.get("x-hamur-root")).toBe("0123456789abcdef")
  expect(await list.json()).toEqual({
    tasks: { "db:seed": { description: "Insert demo rows" }, map: {}, fail: {} },
    scheduledTasks: [{ cron: "@daily", tasks: ["db:seed"] }],
  })
  const seeded = await handler.fetch(post("/app/_hamur/tasks/db:seed", { payload: { count: 3 } }))
  expect([seeded.status, await seeded.json()]).toEqual([200, { result: { inserted: 3 } }])
  const map = await handler.fetch(post("/app/_hamur/tasks/map"))
  expect(parse(await map.text())).toEqual({ result: new Map([[1, 2n]]) })
  expect(await messageOf(await handler.fetch(post("/app/_hamur/tasks/fail", {})))).toEqual([500, "boom"])
  expect(await messageOf(await handler.fetch(post("/app/_hamur/tasks/nope")))).toEqual([404, 'Task "nope" not found'])
  expect(
    await messageOf(
      await handler.fetch(new Request("http://localhost/app/_hamur/tasks/map", { method: "POST", body: "{a" })),
    ),
  ).toEqual([400, "Invalid JSON body"])
  const get = await handler.fetch(new Request("http://localhost/app/_hamur/tasks/map"))
  expect([get.status, get.headers.get("allow")]).toEqual([405, "POST"])
})

test("a build answers 404 for every method on a task path without tasks.http, and for every method but POST with it", async () => {
  const tasks = [entry("echo", defineTask({ run: (payload: unknown) => payload }))]
  const statuses = async (handler: ReturnType<typeof app>) => {
    const answers = []
    for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"]) {
      for (const path of ["/_hamur/tasks", "/_hamur/tasks/echo", "/_hamur/tasks/nope", "/_hamur/tasks/%E0"]) {
        if (method === "POST" && path !== "/_hamur/tasks") continue
        answers.push(
          (
            await handler.fetch(
              new Request(`http://localhost${path}`, { method, headers: { accept: "application/json" } }),
            )
          ).status,
        )
      }
    }
    return new Set(answers)
  }
  expect(await statuses(app(tasks))).toEqual(new Set([404]))
  expect((await app(tasks).fetch(post("/_hamur/tasks/echo", {}, { accept: "application/json" }))).status).toBe(404)
  setEnvValues({ TASKS_TOKEN: TOKEN })
  expect(await statuses(app(tasks, { taskEndpoint: { http: { token: { "~env": "TASKS_TOKEN" } } } }))).toEqual(
    new Set([404]),
  )
})

test("the dev endpoints answer before the app's request hooks and middleware, so hamur task run cannot be refused by them", async () => {
  const handler = app([entry("echo", defineTask({ run: (payload: unknown) => payload }))], {
    dev: true,
    taskEndpoint: { dev: { root: "0123456789abcdef", scheduledTasks: [] } },
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: (server) => void server.hooks.hook("request", () => Promise.reject(createError({ status: 401 }))),
        }),
      },
    ]),
  })
  const ran = await handler.fetch(post("/_hamur/tasks/echo", { payload: 7 }))
  expect([ran.status, await ran.json()]).toEqual([200, { result: 7 }])
  expect(
    (await handler.fetch(new Request("http://localhost/elsewhere", { headers: { accept: "application/json" } })))
      .status,
  ).toBe(401)
})

test("tasks.http runs a task with the bearer token its env reference names; wrong or missing 401, unknown 404 only after the token, GET stays 404", async () => {
  setEnvValues({ TASKS_TOKEN: TOKEN })
  const ran: unknown[] = []
  const tasks = [
    entry("echo", defineTask({ run: (payload: unknown) => (ran.push(payload), payload) })),
    entry("map", defineTask({ run: () => new Map() })),
  ]
  const handler = app(tasks, { taskEndpoint: { http: { token: { "~env": "TASKS_TOKEN" } } } })
  const auth = { authorization: `Bearer ${TOKEN}` }
  let opened = 0
  const ok = await handler.fetch(post("/_hamur/tasks/echo", { payload: { a: 1 } }, auth), {
    disableTimeout: () => void opened++,
  })
  expect(opened).toBe(1)
  await handler.fetch(post("/_hamur/tasks/echo", {}), { disableTimeout: () => void opened++ })
  expect(opened).toBe(1)
  expect([ok.status, await ok.json()]).toEqual([200, { result: { a: 1 } }])
  for (const headers of [
    {},
    { authorization: `Bearer ${"x".repeat(32)}` },
    { authorization: TOKEN },
    { authorization: `Bearer ${TOKEN}x` },
  ] as Record<string, string>[]) {
    const refused = await handler.fetch(post("/_hamur/tasks/echo", { payload: 1 }, headers))
    expect([refused.status, refused.headers.get("www-authenticate")]).toEqual([401, "Bearer"])
  }
  expect((await handler.fetch(post("/_hamur/tasks/nope", {}))).status).toBe(401)
  expect(await messageOf(await handler.fetch(post("/_hamur/tasks/nope", {}, auth)))).toEqual([
    404,
    'Task "nope" not found',
  ])
  expect(await messageOf(await handler.fetch(post("/_hamur/tasks/map", {}, auth)))).toEqual([
    500,
    'Task "map" returned a value JSON cannot hold',
  ])
  expect(
    (
      await handler.fetch(
        new Request("http://localhost/_hamur/tasks", { headers: { ...auth, accept: "application/json" } }),
      )
    ).status,
  ).toBe(404)
  expect(ran).toEqual([{ a: 1 }])
})

test("tasks.http with the env value unset or under 32 characters answers 503 and logs once at error", async () => {
  for (const tasksToken of [undefined, "short"]) {
    setEnvValues(tasksToken === undefined ? {} : { TASKS_TOKEN: tasksToken })
    const records: LogRecord[] = []
    const handler = app([entry("echo", defineTask({ run: () => 1 }))], {
      taskEndpoint: { http: { token: { "~env": "TASKS_TOKEN" } } },
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => void server.addLogSink({ write: (record) => void records.push(record) }),
          }),
        },
      ]),
    })
    for (let i = 0; i < 2; i++)
      expect(
        await messageOf(await handler.fetch(post("/_hamur/tasks/echo", {}, { authorization: "Bearer short" }))),
      ).toEqual([503, "Task endpoint is not configured"])
    expect(records.filter((record) => record.level === "error").map((record) => record.msg)).toEqual([
      'tasks.http needs env "TASKS_TOKEN" (at least 32 characters)',
    ])
  }
})

test("jsonHolds is true only for what JSON writes and reads back", () => {
  for (const value of [null, 1, "a", true, [1, "a"], { a: 1, b: undefined, c: [{ d: null }] }, new Date(0)])
    expect(jsonHolds(value)).toBe(true)
  const cycle: Record<string, unknown> = {}
  cycle.self = cycle
  for (const value of [
    undefined,
    NaN,
    Infinity,
    1n,
    new Map(),
    new Set(),
    [undefined],
    cycle,
    new (class Point {})(),
    () => {},
  ])
    expect(jsonHolds(value)).toBe(false)
})

test("a Workers binding used in a task outside the worker names the binding and points at tasks.http", async () => {
  const subject = 'storage "cache" uses the cloudflare-kv binding "CACHE"'
  app([entry("db:seed", defineTask({ run: () => outsideWorker(subject) }))], { baseURL: "/app/" })
  expect(((await caught(runTask("db:seed"))) as Error).message).toBe(
    `${subject}, which exists only in the deployed worker; run the task there through tasks.http (POST /app/_hamur/tasks/db:seed)`,
  )
  expect(((await caught(outsideWorker(subject))) as Error).message).toBe(
    `${subject}, which exists only in the deployed worker`,
  )
})

test("a Workers storage driver asks again after a failed lookup, so each task's error names that task", async () => {
  const kv = createStorage(
    cloudflareKvDriver({ binding: "CACHE" }, () =>
      outsideWorker('storage "cache" uses the cloudflare-kv binding "CACHE"'),
    ),
  )
  app([entry("a", defineTask({ run: () => kv.getItem("x") })), entry("b", defineTask({ run: () => kv.getItem("x") }))])
  expect(((await caught(runTask("a"))) as Error).message).toEndWith("(POST /_hamur/tasks/a)")
  expect(((await caught(runTask("b"))) as Error).message).toEndWith("(POST /_hamur/tasks/b)")
})

const QUEUE = "TASKS_QUEUE"
const fakeQueue = () => {
  const sent: unknown[][] = []
  return { sent, binding: { send: async (...args: unknown[]) => void sent.push(args) } }
}
const enqueueRoute = (call: () => Promise<unknown>) =>
  rawRoutes([{ name: "q", path: "/q", handler: async () => ({ default: async () => (await call(), "queued") }) }])
const logged = (records: LogRecord[]) =>
  rootPlugins([
    {
      load: async () => ({
        default: (server) => void server.addLogSink({ write: (record) => void records.push(record) }),
      }),
    },
  ])
const flush = async () => {
  for (let i = 0; i < 20; i++) await crypto.subtle.digest("SHA-256", new Uint8Array(1))
}

test("on cloudflare with tasks.queue the binding gets one message { task, payload } with contentType json and delaySeconds", async () => {
  const queue = fakeQueue()
  let ran = false
  const handler = app([entry("echo", defineTask({ run: () => void (ran = true) }))], {
    runtime: { name: "cloudflare" },
    lifetime: "request",
    startup: "request",
    taskQueue: { binding: QUEUE },
    serverRoutes: enqueueRoute(() => enqueue("echo", { a: 1 }, { delay: 5 })),
  })
  const response = await handler.fetch(new Request("http://localhost/q"), {
    env: { [QUEUE]: queue.binding },
    waitUntil: () => {},
  })
  expect(await response.text()).toBe("queued")
  expect(queue.sent).toEqual([
    [
      { task: "echo", payload: '{"a":1}' },
      { contentType: "json", delaySeconds: 5 },
    ],
  ])
  await tick()
  expect(ran).toBe(false)
})

test("on cloudflare a message over 128 KB rejects at the call with its size and nothing is sent", async () => {
  const queue = fakeQueue()
  let error: unknown
  const handler = app([entry("echo", defineTask({ run: () => {} }))], {
    runtime: { name: "cloudflare" },
    lifetime: "request",
    startup: "request",
    taskQueue: { binding: QUEUE },
    serverRoutes: enqueueRoute(() =>
      enqueue("echo", "a".repeat(140 * 1024 - 100)).catch((caught) => void (error = caught)),
    ),
  })
  await handler.fetch(new Request("http://localhost/q"), { env: { [QUEUE]: queue.binding }, waitUntil: () => {} })
  expect((error as Error).message).toBe(
    diagnostic("HAMUR_E2410", "enqueue payload is 140 KB; Cloudflare Queues take 128 KB"),
  )
  expect(queue.sent).toEqual([])
})

test("an unknown name rejects with the 404 of runTask, a payload the serializer cannot write with its message, a delay outside 0 – 43200 with the bounds", async () => {
  let ran = false
  app([entry("echo", defineTask({ run: () => void (ran = true) }))])
  const missing = await caught(enqueue("ech", undefined))
  expect(isHamurError(missing) && [missing.status, missing.message]).toEqual([404, 'Task "ech" not found'])
  expect(((await caught(enqueue("echo", { fn: () => {} }))) as Error).message).toBe(
    diagnostic("HAMUR_E2481", "Cannot serialize a function at payload.fn"),
  )
  for (const delay of [50000, -1, 1.5]) {
    expect(((await caught(enqueue("echo", undefined, { delay }))) as Error).message).toBe(
      diagnostic("HAMUR_E2412", `enqueue delay must be a whole number of seconds from 0 to 43200 (got ${delay})`),
    )
  }
  await tick()
  expect(ran).toBe(false)
})

test("delay without a queue rejects on cloudflare, vercel and netlify", async () => {
  const cases: Array<[string, Partial<AppHandlerOptions>, string]> = [
    ["netlify", {}, "enqueue delay needs a queue on the netlify preset: a function stops after its answer"],
    [
      "cloudflare",
      {},
      "enqueue delay needs a queue on the cloudflare preset: a function stops after its answer; set tasks.queue",
    ],
    [
      "vercel",
      {},
      "enqueue delay needs a queue on the vercel preset: a function stops after its answer; set tasks.queue",
    ],
  ]
  for (const [name, options, message] of cases) {
    app([entry("echo", defineTask({ run: () => {} }))], { runtime: { name }, ...options })
    expect(((await caught(enqueue("echo", undefined, { delay: 5 }))) as Error).message).toBe(
      diagnostic("HAMUR_E2413", message),
    )
  }
})

test("on bun the run starts after the answer was sent, with the payload copied at the call and undefined passed as given", async () => {
  const seen: unknown[] = []
  const payload = { a: 1 }
  const handler = app(
    [
      entry("echo", defineTask({ run: (given: unknown) => void seen.push(given) })),
      entry("report", defineTask({ run: (given: undefined) => void seen.push(given) })),
    ],
    {
      runtime: { name: "bun" },
      serverRoutes: enqueueRoute(async () => {
        await enqueue("echo", payload)
        await enqueue("report", undefined)
        payload.a = 2
      }),
    },
  )
  expect(await (await handler.fetch(new Request("http://localhost/q"))).text()).toBe("queued")
  expect(seen).toEqual([])
  await tick()
  expect(seen).toEqual([{ a: 1 }, undefined])
})

test("an enqueued run and a queue row's run are in no async context of their caller's but the request's", async () => {
  const transaction = new AsyncLocalStorage<string>()
  const seen: unknown[] = []
  app([entry("look", defineTask({ run: (from: string) => void seen.push([from, transaction.getStore()]) }))], {
    runtime: { name: "bun" },
  })
  await transaction.run("open", async () => {
    await enqueue("look", "enqueue")
    await attemptQueued({ task: "look", payload: stringify("queue", "payload") })
    await tick()
    expect(transaction.getStore()).toBe("open")
  })
  expect(seen).toHaveLength(2)
  expect(seen).toContainEqual(["enqueue", undefined])
  expect(seen).toContainEqual(["queue", undefined])
})

test("inside a request the run goes to the platform's waitUntil and starts after the answer", async () => {
  const waited: Promise<unknown>[] = []
  let ran = false
  const handler = app([entry("echo", defineTask({ run: () => void (ran = true) }))], {
    runtime: { name: "netlify" },
    lifetime: "request",
    startup: "request",
    serverRoutes: enqueueRoute(() => enqueue("echo", undefined)),
  })
  const response = await handler.fetch(new Request("http://localhost/q"), {
    waitUntil: (promise) => void waited.push(promise),
  })
  expect(await response.text()).toBe("queued")
  expect(ran).toBe(false)
  expect(waited.length).toBeGreaterThan(0)
  await Promise.all(waited)
  expect(ran).toBe(true)
})

test("a delay is kept on a fake clock", async () => {
  jest.useFakeTimers()
  try {
    let ran = false
    app([entry("echo", defineTask({ run: () => void (ran = true) }))], { runtime: { name: "bun" } })
    await enqueue("echo", undefined, { delay: 2 })
    jest.advanceTimersByTime(1999)
    await flush()
    expect(ran).toBe(false)
    jest.advanceTimersByTime(1)
    await flush()
    expect(ran).toBe(true)
  } finally {
    jest.useRealTimers()
  }
})

test("a failing in-process run is logged with trigger enqueue and reaches task:error", async () => {
  const hooked: unknown[] = []
  const records: LogRecord[] = []
  const boom = new Error("mail failed")
  app([entry("mail", defineTask({ run: () => Promise.reject(boom) }))], {
    runtime: { name: "bun" },
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: (server) => {
            server.addLogSink({ write: (record) => void records.push(record) })
            server.hooks.hook("task:error", (error, info) => void hooked.push([error, info]))
          },
        }),
      },
    ]),
  })
  await enqueue("mail", undefined)
  await tick()
  expect(hooked).toEqual([[boom, { name: "mail", trigger: "enqueue" }]])
  const record = records.find((entry) => entry.level === "error")
  expect([record?.msg, record?.fields]).toEqual(["mail failed", { task: "mail", trigger: "enqueue" }])
})

test("the drain drops the runs still waiting and logs them once at warn", async () => {
  const records: LogRecord[] = []
  let ran = 0
  const handler = app([entry("echo", defineTask({ run: () => void ran++ }))], {
    runtime: { name: "node" },
    serverRoot: logged(records),
  })
  await handler.ready()
  for (const delay of [60, 120, 3600]) await enqueue("echo", { delay }, { delay })
  await handler.close()
  expect(ran).toBe(0)
  expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([
    "3 enqueued task runs were dropped at shutdown (enqueue is not durable on the node preset)",
  ])
})

test("an enqueue during the drain is refused with a warn line, never lost silently", async () => {
  const records: LogRecord[] = []
  const handler = app([entry("echo", defineTask({ run: () => {} }))], {
    runtime: { name: "node" },
    serverRoot: logged(records),
  })
  await handler.ready()
  await handler.close()
  const message = diagnostic(
    "HAMUR_E2414",
    'enqueue("echo") was refused: the server is shutting down (enqueue is not durable on the node preset)',
  )
  expect(((await caught(enqueue("echo", undefined))) as Error).message).toBe(message)
  expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([message])
})

test("an enqueue from a server plugin runs once the plugins have finished", async () => {
  const seen: string[] = []
  const hooked: unknown[] = []
  const handler = app([entry("warm", defineTask({ run: () => void seen.push("warm") }))], {
    runtime: { name: "bun" },
    serverRoot: rootPlugins([
      {
        load: async () => ({
          default: async (server) => {
            server.hooks.hook("task:error", (error, info) => void hooked.push([error, info]))
            await enqueue("warm", undefined)
            await new Promise((resolve) => setTimeout(resolve, 20))
            seen.push("plugin done")
          },
        }),
      },
    ]),
  })
  await handler.ready()
  await tick()
  expect(seen).toEqual(["plugin done", "warm"])
  expect(hooked).toEqual([])
})

test("an enqueue inside a task hands its run to the platform's waitUntil the task run got", async () => {
  const waited: Promise<unknown>[] = []
  let ran = false
  const handler = app(
    [
      entry("outer", defineTask({ run: () => enqueue("inner", undefined) })),
      entry(
        "inner",
        defineTask({ run: async () => (await new Promise((resolve) => setTimeout(resolve, 50)), (ran = true)) }),
      ),
    ],
    {
      runtime: { name: "netlify" },
      lifetime: "request",
      startup: "request",
      serverRoutes: enqueueRoute(() => runTask("outer")),
    },
  )
  expect(
    await (
      await handler.fetch(new Request("http://localhost/q"), { waitUntil: (promise) => void waited.push(promise) })
    ).text(),
  ).toBe("queued")
  expect(ran).toBe(false)
  for (let settled = 0; settled < waited.length; settled = waited.length) await Promise.all(waited)
  expect(ran).toBe(true)
})

test("every enqueue is a run of its own, never joined with another enqueue or a pending runTask", async () => {
  let runs = 0
  app([entry("inc", defineTask({ run: async (_: { id: number }) => (runs++, await tick()) }))], {
    runtime: { name: "bun" },
  })
  const pending = runTask("inc", { id: 1 })
  await enqueue("inc", { id: 1 })
  await enqueue("inc", { id: 1 })
  await pending
  await tick()
  await tick()
  expect(runs).toBe(3)
})

test("in the prerender a delay is refused, and the runs, cloudflare's with tasks.queue included, are awaited before it ends", async () => {
  const seen: unknown[] = []
  const queue = fakeQueue()
  await loadPrerenderServer(async () =>
    app([entry("late", defineTask({ run: async (payload: number) => (await tick(), seen.push(payload)) }))], {
      runtime: { name: "cloudflare" },
      lifetime: "request",
      startup: "request",
      taskQueue: { binding: QUEUE },
    }),
  )
  expect(((await caught(enqueue("late", 1, { delay: 5 }))) as Error).message).toBe(
    diagnostic(
      "HAMUR_E2413",
      "enqueue delay is refused during the prerender: the build ends before the run would start",
    ),
  )
  await enqueue("late", 2)
  expect(seen).toEqual([])
  await settlePrerenderRuns()
  expect(seen).toEqual([2])
  expect(queue.sent).toEqual([])
})

const watched = () => {
  const runs: TaskRunRecord[] = []
  watchTaskRuns((run) => void runs.push(run))
  return runs
}
const byId = (runs: TaskRunRecord[]) => {
  const grouped = new Map<string, TaskRunRecord[]>()
  for (const run of runs) grouped.set(run.id, [...(grouped.get(run.id) ?? []), run])
  return grouped
}
const bytes = (text: string) => new TextEncoder().encode(text).byteLength

afterEach(() => watchTaskRuns(undefined))

test("each of the six triggers makes one record, running and then its final status, with the payload and result text", async () => {
  const runs = watched()
  const handler = app(
    [
      entry("echo", defineTask({ run: (payload: unknown) => payload })),
      entry("fail", defineTask({ run: () => Promise.reject(new Error("seed failed")) })),
    ],
    { runtime: { name: "bun" }, dev: true, taskEndpoint: { dev: { root: "0123456789abcdef", scheduledTasks: [] } } },
  )
  await runTask("echo", { a: 1 })
  expect((await handler.fetch(post("/_hamur/tasks/echo", { payload: 2 }))).status).toBe(200)
  const time = Date.UTC(2024, 0, 1, 9)
  await runScheduled("0 9 * * *", ["echo"], time)
  await runOnStart(["fail"])
  await enqueue("echo", 3)
  await tick()
  expect(await settleTask("echo", 4, { trigger: "queue" })).toBe(true)
  const records = [...byId(runs).values()]
  expect(records.map((record) => record.map(({ status }) => status))).toEqual([
    ["running", "done"],
    ["running", "done"],
    ["running", "done"],
    ["running", "failed"],
    ["pending", "running", "done"],
    ["running", "done"],
  ])
  const final = records.map((record) => record.at(-1)!)
  expect(
    final.map(({ name, trigger, payload, payloadSize, result }) => [name, trigger, payload, payloadSize, result]),
  ).toEqual([
    ["echo", "run", stringify({ a: 1 }), bytes(stringify({ a: 1 })), stringify({ a: 1 })],
    ["echo", "http", stringify(2), bytes(stringify(2)), stringify(2)],
    ["echo", "schedule", stringify(undefined), bytes(stringify(undefined)), undefined],
    ["fail", "start", stringify(undefined), bytes(stringify(undefined)), undefined],
    ["echo", "enqueue", stringify(3), bytes(stringify(3)), stringify(3)],
    ["echo", "queue", stringify(4), bytes(stringify(4)), stringify(4)],
  ])
  expect([final[2]!.createdAt, final[2]!.cron]).toEqual([time, "0 9 * * *"])
  expect(final.filter((record) => record.cron !== undefined)).toHaveLength(1)
  for (const record of final) {
    expect(record.startedAt).toBeGreaterThanOrEqual(record.trigger === "schedule" ? time : record.createdAt)
    expect(Math.round(record.duration! * 10) / 10).toBe(record.duration!)
    expect(record.startsAt).toBeUndefined()
  }
  expect(final[3]!.error?.message).toBe("seed failed")
})

test("a failed run's error has the message, the stack and a HamurError's status; an input refusal is failed with 400", async () => {
  const runs = watched()
  const refuse: StandardSchemaV1<unknown, unknown> = {
    "~standard": { version: 1, vendor: "test", validate: () => ({ issues: [{ message: "no" }] }) },
  }
  app([
    entry("plain", defineTask({ run: () => Promise.reject(new Error("boom")) })),
    entry(
      "teapot",
      defineTask({ run: () => Promise.reject(createError({ status: 418, message: "short and stout" })) }),
    ),
    entry("strict", defineTask({ input: refuse, run: () => {} })),
  ])
  for (const name of ["plain", "teapot", "strict"]) await caught(runTask(name))
  const failed = runs.filter((run) => run.status === "failed")
  expect(failed.map(({ name, error }) => [name, error?.message, error?.status])).toEqual([
    ["plain", "boom", undefined],
    ["teapot", "short and stout", 418],
    ["strict", "Validation failed", 400],
  ])
  expect(failed[0]!.error?.stack).toContain("Error: boom")
  expect(failed[0]!.result).toBeUndefined()
})

test("a 5000-character payload and result are cut at 4096 characters; payloadSize is the whole text's UTF-8 bytes", async () => {
  const runs = watched()
  app([entry("echo", defineTask({ run: (payload: string) => payload }))])
  const payload = "é".repeat(5000)
  await runTask("echo", payload)
  const done = runs.at(-1)!
  expect(done.status).toBe("done")
  expect(done.payload).toBe(stringify(payload).slice(0, 4096))
  expect(done.result).toBe(stringify(payload).slice(0, 4096))
  expect(done.payloadSize).toBe(10_002)
})

test("two joined calls make one record; a call refused before a run exists makes none", async () => {
  const runs = watched()
  app([entry("slow", defineTask({ run: async (payload: { a: number }) => (await tick(), payload.a) }))])
  expect(await Promise.all([runTask("slow", { a: 1 }), runTask("slow", { a: 1 })])).toEqual([1, 1])
  await caught(runTask("nope"))
  await caught(enqueue("nope", undefined))
  expect(runs.map(({ status }) => status)).toEqual(["running", "done"])
  expect(new Set(runs.map(({ id }) => id)).size).toBe(1)
})

test("a delayed enqueue is pending with startsAt; cancelTaskRun cancels it, its task never runs, the in-flight count settles, and a second cancel is false", async () => {
  const runs = watched()
  const busy: boolean[] = []
  watchEnqueued((value) => void busy.push(value))
  try {
    let ran = false
    app([entry("mail", defineTask({ run: () => void (ran = true) }))], { runtime: { name: "bun" } })
    const before = Date.now()
    await enqueue("mail", { to: "a@example.com" }, { delay: 60 })
    const [pending] = runs
    expect(pending?.status).toBe("pending")
    expect(pending!.createdAt).toBeGreaterThanOrEqual(before)
    expect(pending!.startsAt).toBe(pending!.createdAt + 60_000)
    expect(pending!.payload).toBe(stringify({ to: "a@example.com" }))
    expect(cancelTaskRun(pending!.id)).toBe(true)
    await flush()
    expect(runs.map(({ id, status }) => [id, status])).toEqual([
      [pending!.id, "pending"],
      [pending!.id, "cancelled"],
    ])
    expect(runs[1]!.startsAt).toBeUndefined()
    expect(runs[1]!.error).toBeUndefined()
    expect(busy).toEqual([true, false])
    expect(cancelTaskRun(pending!.id)).toBe(false)
    expect(cancelTaskRun("unknown")).toBe(false)
    expect(ran).toBe(false)
  } finally {
    watchEnqueued(() => {})
  }
})

test("a cancel after the timer fired is false and the run goes on under the same id", async () => {
  jest.useFakeTimers()
  try {
    const runs = watched()
    let ran = false
    app([entry("echo", defineTask({ run: () => void (ran = true) }))], { runtime: { name: "bun" } })
    await enqueue("echo", undefined, { delay: 1 })
    const { id } = runs[0]!
    jest.advanceTimersByTime(1000)
    expect(cancelTaskRun(id)).toBe(false)
    await flush()
    expect(ran).toBe(true)
    expect(runs.map((run) => [run.id, run.status])).toEqual([
      [id, "pending"],
      [id, "running"],
      [id, "done"],
    ])
  } finally {
    jest.useRealTimers()
  }
})

test("the drain emits each dropped run as cancelled with the warning it logs", async () => {
  const runs = watched()
  const records: LogRecord[] = []
  const handler = app([entry("echo", defineTask({ run: () => {} }))], {
    runtime: { name: "node" },
    serverRoot: logged(records),
  })
  await handler.ready()
  await enqueue("echo", 1, { delay: 60 })
  await handler.close()
  const message = "1 enqueued task run was dropped at shutdown (enqueue is not durable on the node preset)"
  expect(runs.map(({ status, error }) => [status, error])).toEqual([
    ["pending", undefined],
    ["cancelled", { message }],
  ])
  expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([message])
})

test("a listener that cancels the run it was just told is cancelled by the drain gets no second cancelled record", async () => {
  const runs = watched()
  const handler = app([entry("echo", defineTask({ run: () => {} }))], { runtime: { name: "node" } })
  await handler.ready()
  await enqueue("echo", 1, { delay: 60 })
  const seen: TaskRunRecord[] = []
  const again: boolean[] = []
  watchTaskRuns((run) => {
    seen.push(run)
    if (run.status === "cancelled") again.push(cancelTaskRun(run.id))
  })
  await handler.close()
  expect(runs.map(({ status }) => status)).toEqual(["pending"])
  expect(seen.map(({ status }) => status)).toEqual(["cancelled"])
  expect(again).toEqual([false])
})

test("with no listener nothing is emitted and no id is drawn for a run", async () => {
  const runs = watched()
  watchTaskRuns(undefined)
  app([entry("echo", defineTask({ run: (payload: unknown) => payload }))], { runtime: { name: "bun" } })
  const uuid = spyOn(crypto, "randomUUID")
  try {
    await runTask("echo", { a: 1 })
    await startTask("echo", 2, { trigger: "schedule" })
    expect(uuid).not.toHaveBeenCalled()
    await enqueue("echo", 3)
    await tick()
  } finally {
    uuid.mockRestore()
  }
  expect(runs).toEqual([])
})

test("a db queue row makes no record while it waits, then one per attempt with trigger queue, and each failure reaches task:error once", async () => {
  const runs = watched()
  const hooked: unknown[] = []
  const sent: QueueMessage[] = []
  const boom = new Error("smtp down")
  let attempts = 0
  const handler = app(
    [
      entry(
        "mail",
        defineTask({
          run: (payload: unknown) => {
            if (++attempts === 1) throw boom
            return payload
          },
        }),
      ),
    ],
    {
      runtime: { name: "bun" },
      serverRoot: rootPlugins([
        {
          load: async () => ({
            default: (server) => void server.hooks.hook("task:error", (error, info) => void hooked.push([error, info])),
          }),
        },
      ]),
    },
  )
  await handler.ready()
  setQueueSender(async (message) => void sent.push(message))
  try {
    await enqueue("mail", { to: 1 }, { delay: 60 })
  } finally {
    setQueueSender(undefined)
  }
  expect(runs).toEqual([])
  const [row] = sent
  expect(row).toEqual({ task: "mail", payload: stringify({ to: 1 }) })

  expect(await attemptQueued(row!)).toEqual({ error: boom })
  expect(await attemptQueued(row!)).toBeUndefined()
  const records = [...byId(runs).values()]
  expect(records.map((record) => record.map(({ status, trigger }) => [status, trigger]))).toEqual([
    [
      ["running", "queue"],
      ["failed", "queue"],
    ],
    [
      ["running", "queue"],
      ["done", "queue"],
    ],
  ])
  expect(records.map((record) => record.at(-1)!.payload)).toEqual([row!.payload, row!.payload])
  expect(hooked).toEqual([[boom, { name: "mail", trigger: "queue" }]])

  const unread = await attemptQueued({ task: "mail", payload: "{" })
  expect(unread?.error).toBeInstanceOf(Error)
  expect(hooked.slice(1)).toEqual([[unread!.error, { name: "mail", trigger: "queue" }]])
  expect(byId(runs).size).toBe(2)
})

test("an input that is no Standard Schema is refused with its code", () => {
  expect(() => defineTask({ input: {} as never, run: () => {} })).toThrow(
    diagnostic("HAMUR_E2409", "input must be a Standard Schema"),
  )
})

test("on cloudflare a queue binding the worker's env lacks rejects at the call with its code", async () => {
  let error: unknown
  const handler = app([entry("echo", defineTask({ run: () => {} }))], {
    runtime: { name: "cloudflare" },
    lifetime: "request",
    startup: "request",
    taskQueue: { binding: QUEUE },
    serverRoutes: enqueueRoute(() => enqueue("echo", 1).catch((caught) => void (error = caught))),
  })
  await handler.fetch(new Request("http://localhost/q"), { env: {}, waitUntil: () => {} })
  expect((error as Error).message).toBe(
    diagnostic(
      "HAMUR_E2411",
      `enqueue needs the queue binding ${JSON.stringify(QUEUE)} (tasks.queue.binding), which is not in the worker's env`,
    ),
  )
})

test("close also waits for the work a run adds while closing", async () => {
  let first!: () => void
  let second!: () => void
  let done = false
  const handler = app([
    entry(
      "bg",
      defineTask({
        run(_: undefined, given) {
          given.waitUntil(
            new Promise<void>((resolve) => (first = resolve)).then(() =>
              given.waitUntil(new Promise<void>((resolve) => (second = resolve)).then(() => void (done = true))),
            ),
          )
        },
      }),
    ),
  ])
  await runScheduled("0 9 * * *", ["bg"], Date.now())
  let closed = false
  const closing = handler.close().then(() => void (closed = true))
  await tick()
  first()
  await tick()
  expect(closed).toBe(false)
  second()
  await closing
  expect(done).toBe(true)
})

test("a task started by a task hands its work to the platform's waitUntil", async () => {
  const waited: Promise<unknown>[] = []
  const waitUntil = (promise: Promise<unknown>) => void waited.push(promise)
  const handler = app(
    [
      entry("inner", defineTask({ run: (_: undefined, given) => given.waitUntil(Promise.resolve("inner")) })),
      entry("outer", defineTask({ run: () => runTask("inner") })),
    ],
    {
      serverRoutes: rawRoutes([
        { name: "r", path: "/r", handler: async () => ({ default: async () => (await runTask("outer"), "ok") }) },
      ]),
    },
  )
  await runScheduled("0 9 * * *", ["outer"], Date.now(), waitUntil)
  expect(await Promise.all(waited)).toContain("inner")
  waited.length = 0
  await (await handler.fetch(new Request("http://localhost/r"), { waitUntil })).text()
  expect(await Promise.all(waited)).toContain("inner")
})
