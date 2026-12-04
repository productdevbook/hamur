import { expect, test } from "bun:test"
import type { DevtoolsRegistry, TaskRunRecord } from "hamur/kit"
import { createTasksRoute, tasksAnswer } from "./tasks.ts"

const run = (id: string, status: TaskRunRecord["status"], extra: Partial<TaskRunRecord> = {}) =>
  ({ id, name: "echo", trigger: "enqueue", status, createdAt: 1, payloadSize: 0, ...extra }) as TaskRunRecord

function route(runs: TaskRunRecord[], cancel: (id: string) => Promise<boolean> = async () => true) {
  const rpc: DevtoolsRegistry["rpc"] = {
    get: (name) =>
      name === "devtools:task-runs"
        ? { call: async () => runs, module: "devtools" }
        : name === "devtools:task-cancel"
          ? { call: (args) => cancel((args as { id: string }).id), module: "devtools" }
          : undefined,
  }
  const handler = createTasksRoute(rpc)
  return async (param: string | undefined, method: string, body?: unknown) => {
    const request = new Request("http://localhost/_hamur/devtools/api/tasks", {
      method,
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
    })
    const answer = await handler.answer(request, param)
    if (!(answer instanceof Response)) return { status: 200, body: answer }
    const text = await answer.text()
    return { status: answer.status, body: text ? JSON.parse(text) : undefined }
  }
}

test("tasks/runs answers every status and tasks/pending only the pending runs, soonest start first", async () => {
  const call = route([
    run("done", "done"),
    run("late", "pending", { startsAt: 90 }),
    run("soon", "pending", { startsAt: 10 }),
    run("cancelled", "cancelled"),
    run("running", "running"),
  ])
  expect((await call("runs", "GET")).body).toEqual({
    runs: [
      expect.objectContaining({ id: "done" }),
      expect.objectContaining({ id: "late" }),
      expect.objectContaining({ id: "soon" }),
      expect.objectContaining({ id: "cancelled" }),
      expect.objectContaining({ id: "running" }),
    ],
  })
  expect(((await call("pending", "GET")).body as { runs: TaskRunRecord[] }).runs.map(({ id }) => id)).toEqual([
    "soon",
    "late",
  ])
})

test("tasks/cancel answers 400, 404 and 409 with the design's words, and 204 when the run was cancelled", async () => {
  const sent: string[] = []
  const call = route([run("p", "pending"), run("d", "done"), run("r", "running"), run("q", "pending")], async (id) => {
    sent.push(id)
    return id === "p"
  })
  for (const body of ["not json", "[1]", "null", { id: 5 }, {}])
    expect(await call("cancel", "POST", body)).toEqual({
      status: 400,
      body: { error: "The body must be a JSON object { id }" },
    })
  expect(await call("cancel", "POST", { id: "nope" })).toEqual({ status: 404, body: { error: 'No task run "nope"' } })
  expect(await call("cancel", "POST", { id: "d" })).toEqual({
    status: 409,
    body: { error: 'Task run "d" is done; only a pending run can be cancelled' },
  })
  expect(await call("cancel", "POST", { id: "r" })).toEqual({
    status: 409,
    body: { error: 'Task run "r" is running; only a pending run can be cancelled' },
  })
  expect(sent).toEqual([])
  expect(await call("cancel", "POST", { id: "q" })).toEqual({
    status: 409,
    body: { error: 'Task run "q" started before the cancel reached it' },
  })
  expect((await call("cancel", "POST", { id: "p" })).status).toBe(204)
  expect(sent).toEqual(["q", "p"])
})

test("a generation that does not answer the cancel in time answers 504 with its message", async () => {
  const call = route([run("p", "pending")], () =>
    Promise.reject(new Error("The server process did not answer the cancel within 5 s")),
  )
  expect(await call("cancel", "POST", { id: "p" })).toEqual({
    status: 504,
    body: { error: "The server process did not answer the cancel within 5 s" },
  })
})

test("a wrong method answers 405 with allow, and an unknown name 404", async () => {
  const call = route([])
  expect((await call("runs", "POST")).status).toBe(405)
  expect((await call("pending", "POST")).status).toBe(405)
  expect((await call("cancel", "GET")).status).toBe(405)
  expect(await call("nope", "GET")).toEqual({
    status: 404,
    body: { error: 'No devtools data route "tasks/nope"; use tasks/runs, tasks/pending or tasks/cancel' },
  })
  expect((await call(undefined, "GET")).status).toBe(404)
})

test("the Tasks part lists name, description, file from the root, queued listeners and each schedule's next firing in UTC", () => {
  const now = Date.UTC(2026, 11, 3, 10, 30)
  expect(
    tasksAnswer(
      [
        { name: "report", file: "/app/server/tasks/report.ts", description: "Weekly report" },
        { name: "listener:mail", file: "/app/server/listeners/mail.ts", listener: "order.placed" },
        { name: "ext", file: "/elsewhere/ext.ts" },
      ],
      { "0 9 * * *": ["report", "ext"], "not a cron": "report" },
      "/app",
      now,
    ),
  ).toEqual({
    tasks: [
      {
        name: "report",
        description: "Weekly report",
        file: "server/tasks/report.ts",
        schedules: [{ cron: "0 9 * * *", next: Date.UTC(2026, 11, 4, 9, 0) }, { cron: "not a cron" }],
      },
      { name: "listener:mail", file: "server/listeners/mail.ts", listener: "order.placed", schedules: [] },
      {
        name: "ext",
        file: "/elsewhere/ext.ts",
        schedules: [{ cron: "0 9 * * *", next: Date.UTC(2026, 11, 4, 9, 0) }],
      },
    ],
  })
})
