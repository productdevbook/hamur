import { expect, test } from "bun:test"
import type { TaskRunRecord } from "hamur/kit"
import {
  durationText,
  failureText,
  KEPT_SETTLED,
  mergeRuns,
  newestFirst,
  payloadBody,
  pendingFirst,
} from "./tasks-model.ts"

const run = (id: string, status: TaskRunRecord["status"], createdAt = 1, extra: Partial<TaskRunRecord> = {}) =>
  ({ id, name: "echo", trigger: "run", status, createdAt, payloadSize: 0, ...extra }) as TaskRunRecord

test("a push merges by id and the tab keeps the newest 200 settled runs and every unsettled one", () => {
  const runs = new Map<string, TaskRunRecord>()
  mergeRuns(runs, [run("p", "pending", 0)])
  for (let n = 1; n <= KEPT_SETTLED + 1; n++) mergeRuns(runs, [run(`d${n}`, "done", n)])
  expect(runs.size).toBe(KEPT_SETTLED + 1)
  expect(runs.has("d1")).toBe(false)
  expect(runs.has("p")).toBe(true)
  mergeRuns(runs, [run("p", "cancelled", 0)])
  expect(runs.get("p")!.status).toBe("cancelled")
  mergeRuns(runs, [run("p", "pending", 0)])
  expect(runs.get("p")!.status).toBe("cancelled")
})

test("runs sort newest first and pending runs soonest start first", () => {
  const runs = new Map([
    ["a", run("a", "done", 1)],
    ["b", run("b", "pending", 2, { startsAt: 50 })],
    ["c", run("c", "pending", 3, { startsAt: 20 })],
  ])
  expect(newestFirst(runs).map(({ id }) => id)).toEqual(["c", "b", "a"])
  expect(pendingFirst(runs).map(({ id }) => id)).toEqual(["c", "b"])
})

test("the payload box is JSON or empty, and a failed task answer shows its message", () => {
  expect(payloadBody("")).toBe("{}")
  expect(payloadBody(' {"a":1} ')).toBe('{"payload":{"a":1}}')
  expect(() => payloadBody("{")).toThrow(/^The payload must be JSON: /)
  expect(failureText(500, '{"message":"boom"}')).toBe("boom")
  expect(failureText(502, "bad gateway")).toBe("bad gateway")
  expect(failureText(500, "")).toBe("The task endpoint answered 500")
  expect(durationText(12.3)).toBe("12.3 ms")
  expect(durationText(1500)).toBe("1.50 s")
  expect(durationText(undefined)).toBe("–")
})
