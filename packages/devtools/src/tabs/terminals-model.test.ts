import { expect, test } from "bun:test"
import {
  applyProcessEvent,
  filterLogs,
  keep,
  KEPT,
  logText,
  parseLogEvent,
  processView,
  statusText,
  type LogEntry,
  type ProcessView,
} from "./terminals-model.ts"

const record = (level: LogEntry["level"], msg: string, reqId?: string): LogEntry => ({
  time: Date.UTC(2026, 10, 26, 9, 5, 7, 42),
  level,
  msg,
  bindings: reqId ? { name: "hamur", reqId } : { name: "hamur" },
})

test("parseLogEvent reads a record of /_hamur/logs and refuses what is not one", () => {
  expect(
    parseLogEvent(JSON.stringify({ time: 1, level: "info", msg: "GET / 200", bindings: { reqId: "r1" } })),
  ).toEqual({ time: 1, level: "info", msg: "GET / 200", bindings: { reqId: "r1" } })
  expect(parseLogEvent(JSON.stringify({ time: 1, level: "info", msg: "no bindings" }))!.bindings).toEqual({})
  expect(parseLogEvent("not json")).toBeUndefined()
  expect(parseLogEvent(JSON.stringify({ time: 1, level: "loud", msg: "x", bindings: {} }))).toBeUndefined()
  expect(parseLogEvent("null")).toBeUndefined()
})

test("filterLogs keeps the chosen levels and, with a request id, that request's lines only", () => {
  const records = [
    record("info", "GET /a 200", "a"),
    record("debug", "cache hit", "a"),
    record("warn", "slow", "b"),
    record("error", "boom", "a"),
    record("info", "Server built"),
  ]
  const levels = new Set(["info", "warn", "error"] as const)
  expect(filterLogs(records, { levels, reqId: "" }).map(({ msg }) => msg)).toEqual([
    "GET /a 200",
    "slow",
    "boom",
    "Server built",
  ])
  expect(filterLogs(records, { levels, reqId: " a " }).map(({ msg }) => msg)).toEqual(["GET /a 200", "boom"])
  expect(filterLogs(records, { levels: new Set(["debug"] as const), reqId: "a" }).map(({ msg }) => msg)).toEqual([
    "cache hit",
  ])
  expect(filterLogs(records, { levels, reqId: "zzz" })).toEqual([])
})

test("logText writes the time, the logger name, the message, the fields and an error's message", () => {
  const entry = {
    ...record("error", "failed"),
    fields: { status: 500, path: "/x" },
    err: { type: "Error", message: "boom" },
  }
  expect(logText(entry)).toMatch(/^\d\d:\d\d:\d\d\.\d{3} \[hamur\] failed status=500 path=\/x boom$/)
})

test("keep drops the oldest past 1000", () => {
  const list: number[] = []
  for (let index = 0; index < KEPT + 5; index++) keep(list, index)
  expect(list).toHaveLength(KEPT)
  expect(list[0]).toBe(5)
})

test("a process push adds its line with the stream and changes its status; an unknown name is reported", () => {
  const views = new Map<string, ProcessView>([
    [
      "watcher",
      processView({
        name: "watcher",
        module: "m",
        command: "bun",
        args: ["x"],
        status: "running",
        lines: ["a", "b"],
        stderr: [1],
      }),
    ],
  ])
  expect(views.get("watcher")!.lines).toEqual([
    { text: "a", stderr: false },
    { text: "b", stderr: true },
  ])
  expect(applyProcessEvent(views, { name: "watcher", line: "c", stderr: true })).toBe(true)
  expect(applyProcessEvent(views, { name: "watcher", status: "exited", code: 1 })).toBe(true)
  expect(views.get("watcher")!.lines.at(-1)).toEqual({ text: "c", stderr: true })
  expect(statusText(views.get("watcher")!)).toBe("exited with code 1")
  expect(applyProcessEvent(views, { name: "watcher", status: "running" })).toBe(true)
  expect(views.get("watcher")!.code).toBeUndefined()
  expect(statusText(views.get("watcher")!)).toBe("running")
  expect(statusText({ status: "failed" })).toBe("could not start")
  expect(applyProcessEvent(views, { name: "other", line: "x" })).toBe(false)
})
