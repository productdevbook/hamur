import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterAll, beforeAll, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import {
  defineAppEvents,
  defineListener,
  emitAppEvent,
  listenerTask,
  setAppEvents,
  type AppEventsTable,
  type Listener,
} from "./app-events.ts"
import type { RequestStore } from "./context.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import type { TaskEntry } from "./task.ts"
import { listTasks } from "./task.ts"

const base = {
  routes: [] as LazyRoute[],
  adapter: { render: async () => ({ body: "" }) },
  rootId: "r",
  asyncContext: () => new AsyncLocalStorage<RequestStore>(),
  writeLine: () => {},
} satisfies Partial<AppHandlerOptions>

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 5))

function object(shape: Record<string, "string" | "number">): StandardSchemaV1<unknown, Record<string, unknown>> {
  return {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value) => {
        for (const [key, type] of Object.entries(shape)) {
          const field = (value as Record<string, unknown> | null)?.[key]
          if (typeof field !== type) return { issues: [{ message: `Expected ${type}`, path: [key] }] }
        }
        return { value: value as Record<string, unknown> }
      },
    },
  }
}

const events = defineAppEvents({
  "user.registered": object({ userId: "string" }),
  "order.paid": object({ orderId: "string", total: "number" }),
})

function install(
  listeners: Array<{ name: string; on: string; listener: Listener }>,
  options: Partial<AppHandlerOptions> = {},
) {
  const table: AppEventsTable = {
    events: [async () => ({ default: events })],
    listeners: listeners.map(({ name, on, listener }) => ({
      name,
      on,
      queue: listener.queue === true,
      load: async () => ({ default: listener }),
    })),
  }
  setAppEvents(table)
  const tasks: TaskEntry[] = listeners
    .filter(({ listener }) => listener.queue === true)
    .map(({ name, listener }) => ({
      name: `listener:${name}`,
      load: async () => ({ default: listenerTask(listener) }),
    }))
  return createAppHandler({ ...base, tasks, ...options })
}

const caught = (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: unknown) => error,
  )

test("both synchronous listeners run when one throws, and the call rejects with that error", async () => {
  const ran: string[] = []
  install([
    {
      name: "fails",
      on: "user.registered",
      listener: defineListener({
        on: "user.registered",
        run: async () => {
          ran.push("fails")
          throw new Error("boom")
        },
      }),
    },
    {
      name: "slow",
      on: "user.registered",
      listener: defineListener({
        on: "user.registered",
        run: async () => {
          await tick()
          ran.push("slow")
        },
      }),
    },
  ])
  const error = await caught(emitAppEvent("user.registered", { userId: "u1" }))
  expect((error as Error).message).toBe("boom")
  expect(error).not.toBeInstanceOf(AggregateError)
  expect(ran.sort()).toEqual(["fails", "slow"])
})

test("several throwing listeners reject with an AggregateError of all of them", async () => {
  const listener = (message: string) =>
    defineListener({
      on: "user.registered",
      run: () => {
        throw new Error(message)
      },
    })
  install([
    { name: "a", on: "user.registered", listener: listener("one") },
    { name: "b", on: "user.registered", listener: listener("two") },
  ])
  const error = (await caught(emitAppEvent("user.registered", { userId: "u1" }))) as AggregateError
  expect(error).toBeInstanceOf(AggregateError)
  expect(error.message).toBe('emitAppEvent("user.registered"): 2 listeners threw')
  expect(error.errors.map((inner: Error) => inner.message).sort()).toEqual(["one", "two"])
})

test("nothing is enqueued after a synchronous listener threw, and the queued listener is enqueued otherwise", async () => {
  const queued: unknown[] = []
  const queuedListener = defineListener({
    on: "user.registered",
    queue: true,
    run: (payload: unknown) => void queued.push(payload),
  })
  let fail = true
  install([
    { name: "welcome", on: "user.registered", listener: queuedListener },
    {
      name: "sync",
      on: "user.registered",
      listener: defineListener({
        on: "user.registered",
        run: () => {
          if (fail) throw new Error("boom")
        },
      }),
    },
  ])
  await caught(emitAppEvent("user.registered", { userId: "u1" }))
  await tick()
  expect(queued).toEqual([])
  fail = false
  await emitAppEvent("user.registered", { userId: "u2" })
  await tick()
  expect(queued).toEqual([{ userId: "u2" }])
})

test("a queued listener is a task named listener:<name>, listed with the others, and its ctx comes from the task", async () => {
  const seen: Array<{ listener: string; hasLog: boolean }> = []
  install([
    {
      name: "mail:welcome",
      on: "user.registered",
      listener: defineListener({
        on: "user.registered",
        queue: true,
        run: (_payload: unknown, ctx) =>
          void seen.push({ listener: ctx.listener, hasLog: typeof ctx.log.info === "function" }),
      }),
    },
  ])
  expect(listTasks().map(({ name }) => name)).toEqual(["listener:mail:welcome"])
  await emitAppEvent("user.registered", { userId: "u1" })
  await tick()
  expect(seen).toEqual([{ listener: "mail:welcome", hasLog: true }])
})

test("on cloudflare a queued listener is one message { task, payload } to the queue binding", async () => {
  const sent: unknown[][] = []
  const binding = { send: async (...args: unknown[]) => void sent.push(args) }
  const handler = install(
    [
      {
        name: "welcome",
        on: "user.registered",
        listener: defineListener({ on: "user.registered", queue: true, run: () => {} }),
      },
    ],
    {
      runtime: { name: "cloudflare" },
      lifetime: "request",
      startup: "request",
      taskQueue: { binding: "TASKS_QUEUE" },
      serverRoutes: rawRoutes([
        {
          name: "emit",
          path: "/emit",
          handler: async () => ({
            default: async () => (await emitAppEvent("user.registered", { userId: "u1" }), "emitted"),
          }),
        },
      ]),
    },
  )
  const response = await handler.fetch(new Request("http://localhost/emit"), {
    env: { TASKS_QUEUE: binding },
    waitUntil: () => {},
  })
  expect(await response.text()).toBe("emitted")
  expect(sent).toEqual([
    [
      { task: "listener:welcome", payload: '{"userId":"u1"}' },
      { contentType: "json", delaySeconds: 0 },
    ],
  ])
})

test("a refused payload throws the schema's first issue and its path, and no listener runs", async () => {
  let ran = false
  install([
    {
      name: "a",
      on: "order.paid",
      listener: defineListener({ on: "order.paid", run: () => void (ran = true) }),
    },
  ])
  const error = (await caught(emitAppEvent("order.paid", { orderId: "o1", total: "10" } as never))) as Error
  expect(error.message).toBe(
    diagnostic(
      "HAMUR_E2417",
      'emitAppEvent("order.paid"): the payload is refused by its schema: Expected number at total',
    ),
  )
  expect(ran).toBe(false)
})

test("an event the build did not see rejects, and defineListener refuses an unknown key", async () => {
  install([])
  const error = (await caught(emitAppEvent("nope" as never, {} as never))) as Error
  expect(error.message).toBe(
    diagnostic(
      "HAMUR_E2416",
      'emitAppEvent("nope"): not an app event; declare it in server/events.ts or in a module\'s addAppEvents file',
    ),
  )
  expect(() => defineListener({ on: "x", run: () => {}, retries: 3 } as never)).toThrow(
    diagnostic("HAMUR_E2408", 'defineListener has no "retries"; it takes on, queue, run'),
  )
})

let dir: string
const REPO = join(import.meta.dir, "../../../..")
const SRC = join(REPO, "packages/hamur/src")

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-app-event-types-"))
  const base = await Bun.file(join(REPO, "tsconfig/base.json")).json()
  await Bun.write(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        ...base.compilerOptions,
        typeRoots: [join(REPO, "node_modules/@types")],
        paths: { hamur: [join(SRC, "index.ts")], "hamur/*": [join(SRC, "*/index.ts")] },
      },
      include: ["check.ts"],
    }),
  )
})

afterAll(() => rm(dir, { recursive: true, force: true }))

async function typecheck(source: string): Promise<{ output: string; code: number }> {
  await Bun.write(join(dir, "check.ts"), source)
  const proc = Bun.spawn([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", dir], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

const typed = `
import { defineListener, emitAppEvent } from "hamur/server";

declare module "hamur/server" {
  interface HamurAppEvents {
    "user.registered": { userId: string };
    "order.paid": { orderId: string; total: number };
  }
}

export const listener = defineListener({
  on: "order.paid",
  run: (payload) => {
    const total: number = payload.total;
    return total;
  },
});
`

test("emitAppEvent and a listener are typed by HamurAppEvents; a wrong payload, a misspelt event and a wrong listener use fail tsc", async () => {
  const ok = await typecheck(`${typed}\nexport const sent = emitAppEvent("order.paid", { orderId: "o1", total: 2 });\n`)
  expect(ok.output).toBe("")
  expect(ok.code).toBe(0)
  for (const bad of [
    `emitAppEvent("order.paid", { orderId: "o1", total: "2" })`,
    `emitAppEvent("order.paid", { orderId: "o1" })`,
    `emitAppEvent("order.payd", { orderId: "o1", total: 2 })`,
    `defineListener({ on: "user.registered", run: (payload) => payload.total })`,
  ]) {
    const wrong = await typecheck(`${typed}\nexport const bad = ${bad};\n`)
    expect(wrong.code).not.toBe(0)
    expect(wrong.output).toContain("check.ts")
  }
}, 120_000)

const transforming = `
import { defineAppEvents, defineListener, emitAppEvent } from "hamur/server";
import type { AppEventInputs, AppEventPayloads, StandardSchemaV1 } from "hamur/server";

declare const paid: StandardSchemaV1<{ total: string }, { total: number }>;
declare const added: StandardSchemaV1<unknown, { count: number }>;
export const events = defineAppEvents({ "order.paid": paid, "cart.added": added });

declare module "hamur/server" {
  interface HamurAppEvents extends AppEventPayloads<typeof events> {}
  interface HamurAppEventInputs extends AppEventInputs<typeof events> {}
}

export const listener = defineListener({
  on: "order.paid",
  run: (payload) => {
    const total: number = payload.total;
    return total;
  },
});
`

test("emitAppEvent takes the input of a schema that transforms, its listener the output", async () => {
  const ok = await typecheck(
    `${transforming}\nexport const sent = [emitAppEvent("order.paid", { total: "2" }), emitAppEvent("cart.added", { count: 1 })];\n`,
  )
  expect(ok.output).toBe("")
  expect(ok.code).toBe(0)
  for (const bad of [
    `emitAppEvent("order.paid", { total: true })`,
    `emitAppEvent("cart.added", { count: "1" })`,
    `defineListener({ on: "order.paid", run: (payload) => payload.total.length })`,
  ]) {
    const wrong = await typecheck(`${transforming}\nexport const bad = ${bad};\n`)
    expect(wrong.code).not.toBe(0)
    expect(wrong.output).toContain("check.ts")
  }
}, 120_000)

test("a schema that is no Standard Schema and a listener without an event name are refused with their codes", () => {
  expect(() => defineAppEvents({ x: {} as never })).toThrow(
    diagnostic("HAMUR_E2409", 'the schema of app event "x" must be a Standard Schema'),
  )
  expect(() => defineListener({ on: 1, run: () => {} } as never)).toThrow(
    diagnostic("HAMUR_E2415", "on must be an app event name"),
  )
})
