import { expect, jest, test } from "bun:test"
import type { TaskRunRecord, TaskTrigger } from "../server/task.ts"
import { createTaskRunHub, createTaskRunPoster, TASK_CANCEL_TIMEOUT, TASK_PROCESS_ENDED } from "./task-runs.ts"

interface Gen {
  name: string
  exited: boolean
}

const run = (id: string, status: TaskRunRecord["status"], createdAt = 1, extra: Partial<TaskRunRecord> = {}) =>
  ({ id, name: "echo", trigger: "enqueue", status, createdAt, payloadSize: 0, ...extra }) as TaskRunRecord

function hub(options: { size?: number; timeoutMs?: number } = {}) {
  const sent: Array<[string, string]> = []
  const pushed: TaskRunRecord[][] = []
  const value = createTaskRunHub<Gen>({
    send: (generation, id) => void sent.push([generation.name, id]),
    alive: (generation) => !generation.exited,
    push: (runs) => void pushed.push(runs),
    ...options,
  })
  return { value, sent, pushed }
}

test("the hub keeps every pending and running run and the newest 200 settled ones, newest createdAt first", () => {
  const { value } = hub()
  const generation: Gen = { name: "a", exited: false }
  value.accept(generation, [run("pending", "pending", 0), run("running", "running", 0)])
  for (let n = 1; n <= 201; n++) value.accept(generation, [run(`d${n}`, "done", n)])
  const ids = value.list().map(({ id }) => id)
  expect(ids).toHaveLength(202)
  expect(ids.filter((id) => id.startsWith("d"))).toHaveLength(200)
  expect(ids).not.toContain("d1")
  expect(ids).toContain("d2")
  expect(ids).toContain("pending")
  expect(ids).toContain("running")
  expect(ids[0]).toBe("d201")
})

test("a newer record replaces the older one, and a settled run is not brought back by an unsettled record", () => {
  const { value, pushed } = hub()
  const generation: Gen = { name: "a", exited: false }
  value.accept(generation, [run("x", "pending", 5, { startsAt: 9 })])
  value.accept(generation, [run("x", "running", 5)])
  value.accept(generation, [run("x", "done", 5, { duration: 1 })])
  value.accept(generation, [run("x", "running", 5)])
  expect(value.list()).toEqual([run("x", "done", 5, { duration: 1 })])
  expect(pushed.map(([only]) => only!.status)).toEqual(["pending", "running", "done"])
})

test("a settled record that replaces an older one counts as the newest settled one", () => {
  const { value } = hub({ size: 2 })
  const generation: Gen = { name: "a", exited: false }
  value.accept(generation, [run("a", "pending", 1), run("b", "done", 2), run("c", "done", 3)])
  value.accept(generation, [run("a", "cancelled", 1)])
  expect(value.list().map(({ id }) => id)).toEqual(["c", "a"])
})

test("when a generation's process ends, the hub settles its pending runs as cancelled and its running runs as failed, and leaves the others alone", () => {
  const { value, pushed } = hub()
  const gone: Gen = { name: "gone", exited: false }
  const other: Gen = { name: "other", exited: false }
  value.accept(gone, [run("p", "pending", 1, { startsAt: 5 }), run("r", "running", 2), run("d", "done", 3)])
  value.accept(other, [run("o", "pending", 4)])
  gone.exited = true
  value.ended(gone)
  const byId = Object.fromEntries(value.list().map((entry) => [entry.id, entry]))
  expect(byId.p).toMatchObject({ status: "cancelled", error: { message: TASK_PROCESS_ENDED } })
  expect(byId.p!.startsAt).toBeUndefined()
  expect(byId.r).toMatchObject({ status: "failed", error: { message: TASK_PROCESS_ENDED } })
  expect(byId.d!.status).toBe("done")
  expect(byId.o!.status).toBe("pending")
  expect(pushed.at(-1)!.map(({ id }) => id)).toEqual(["p", "r"])
})

test("a cancel goes to the generation that sent the run, a retired one included, and resolves with its answer", async () => {
  const { value, sent } = hub()
  const current: Gen = { name: "current", exited: false }
  const retired: Gen = { name: "retired", exited: false }
  value.accept(retired, [run("old", "pending")])
  value.accept(current, [run("new", "pending")])
  const first = value.cancel("old")
  expect(sent).toEqual([["retired", "old"]])
  value.answer("old", true)
  expect(await first).toBe(true)
  const second = value.cancel("new")
  value.answer("new", false)
  expect(await second).toBe(false)
  expect(sent).toEqual([
    ["retired", "old"],
    ["current", "new"],
  ])
})

test("a cancel of an unknown run or a generation that exited sends nothing and resolves false", async () => {
  const { value, sent } = hub()
  const generation: Gen = { name: "a", exited: false }
  value.accept(generation, [run("x", "pending")])
  generation.exited = true
  expect(await value.cancel("x")).toBe(false)
  expect(await value.cancel("nope")).toBe(false)
  expect(sent).toEqual([])
})

test("a generation that does not answer within 5 s rejects the cancel with the design's message", async () => {
  jest.useFakeTimers()
  try {
    const { value } = hub()
    value.accept({ name: "a", exited: false }, [run("x", "pending")])
    const result = value.cancel("x").then(
      () => "resolved",
      (error: Error) => error.message,
    )
    jest.advanceTimersByTime(4999)
    jest.advanceTimersByTime(1)
    expect(await result).toBe("The server process did not answer the cancel within 5 s")
    expect(TASK_CANCEL_TIMEOUT).toBe("The server process did not answer the cancel within 5 s")
  } finally {
    jest.useRealTimers()
  }
})

test("a process that ends while a cancel waits resolves it false", async () => {
  const { value } = hub()
  const generation: Gen = { name: "a", exited: false }
  value.accept(generation, [run("x", "pending")])
  const result = value.cancel("x")
  generation.exited = true
  value.ended(generation)
  expect(await result).toBe(false)
})

test("the poster sends the latest record of each id at most once per 100 ms and flushes on demand", () => {
  jest.useFakeTimers()
  try {
    const posted: TaskRunRecord[][] = []
    const poster = createTaskRunPoster((runs) => void posted.push(runs))
    poster.add(run("a", "pending"))
    poster.add(run("a", "running"))
    poster.add(run("b", "pending"))
    jest.advanceTimersByTime(99)
    expect(posted).toEqual([])
    jest.advanceTimersByTime(1)
    expect(posted.map((runs) => runs.map(({ id, status }) => [id, status]))).toEqual([
      [
        ["a", "running"],
        ["b", "pending"],
      ],
    ])
    poster.add(run("c", "done"))
    poster.flush()
    expect(posted).toHaveLength(2)
    jest.advanceTimersByTime(1000)
    expect(posted).toHaveLength(2)
  } finally {
    jest.useRealTimers()
  }
})

test("runs of all six triggers keep their trigger and status through the hub", () => {
  const { value } = hub()
  const triggers: TaskTrigger[] = ["run", "http", "schedule", "start", "enqueue", "queue"]
  value.accept(
    { name: "a", exited: false },
    triggers.map((trigger, at) => run(trigger, at % 2 ? "failed" : "done", at, { trigger })),
  )
  expect(value.list().map(({ trigger, status }) => [trigger, status])).toEqual([
    ["queue", "failed"],
    ["enqueue", "done"],
    ["start", "failed"],
    ["schedule", "done"],
    ["http", "failed"],
    ["run", "done"],
  ])
})
