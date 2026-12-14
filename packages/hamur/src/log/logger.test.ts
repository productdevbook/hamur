import { expect, mock, test } from "bun:test"
import * as format from "./format.ts"
import { createLogger, type LogRecord, type LogSink } from "./logger.ts"

const memory = () => {
  const records: LogRecord[] = []
  const sink: LogSink = { write: (record) => void records.push(record) }
  return { records, sink }
}

test("a logger at info writes info to fatal and drops trace and debug without calling the sink or the formatter", () => {
  const write = mock((_record: LogRecord) => {})
  const json = mock(format.formatJson)
  const log = createLogger({ level: "info", sink: { write: (record) => (write(record), void json(record)) } })
  log.trace("t")
  log.debug("d", { a: 1 })
  expect(write).not.toHaveBeenCalled()
  expect(json).not.toHaveBeenCalled()
  log.info("i")
  log.warn("w")
  log.error("e")
  log.fatal("f")
  expect(write.mock.calls.map(([record]) => record.level)).toEqual(["info", "warn", "error", "fatal"])
  expect(log.enabled("debug")).toBe(false)
  expect(log.enabled("info")).toBe(true)
  expect(log.level).toBe("info")
})

test("silent writes nothing", () => {
  const { records, sink } = memory()
  const log = createLogger({ level: "silent", sink })
  for (const level of ["trace", "debug", "info", "warn", "error", "fatal"] as const) log[level]("x")
  expect(records).toEqual([])
  expect(log.enabled("fatal")).toBe(false)
})

test("setLevel changes every child at once", () => {
  const { records, sink } = memory()
  const log = createLogger({ level: "info", sink })
  const child = log.child({ name: "m" })
  child.debug("hidden")
  log.setLevel("debug")
  child.debug("shown")
  expect(records.map((record) => record.msg)).toEqual(["shown"])
  expect(child.level).toBe("debug")
})

test("child bindings stack and fields stay apart", () => {
  const { records, sink } = memory()
  const log = createLogger({ sink })
  log.child({ a: 1 }).child({ b: 2 }).info("m", { c: 3 })
  expect(records).toHaveLength(1)
  expect(records[0]).toMatchObject({ level: "info", msg: "m", bindings: { a: 1, b: 2 }, fields: { c: 3 } })
  expect(typeof records[0]!.time).toBe("number")
})

test("an error first is written as err; its message is msg unless one is given", () => {
  const { records, sink } = memory()
  const log = createLogger({ sink })
  const error = new Error("x")
  log.error(error, "failed")
  log.error(error)
  log.warn(error, "with fields", { id: 7 })
  expect(records[0]).toMatchObject({ msg: "failed", err: error })
  expect(records[1]).toMatchObject({ msg: "x", err: error })
  expect(records[2]).toMatchObject({ msg: "with fields", err: error, fields: { id: 7 } })
  expect(records[0]).not.toHaveProperty("fields")
})

test("a sink that throws three times is removed, one line says so, and other sinks still get records", () => {
  const fallback = memory()
  const other = memory()
  const log = createLogger({ sink: fallback.sink })
  let calls = 0
  log.addSink({
    write() {
      calls++
      throw new Error("disk full")
    },
  })
  log.addSink(other.sink)
  for (let i = 0; i < 5; i++) log.info(`m${i}`)
  expect(calls).toBe(3)
  expect(other.records.map((record) => record.msg)).toEqual(["m0", "m1", "m2", "m3", "m4"])
  const notices = fallback.records.filter((record) => record.level === "warn")
  expect(notices).toHaveLength(1)
  expect(notices[0]!.msg).toBe("A log sink threw 3 times and was removed: disk full")
  expect(fallback.records.filter((record) => record.level === "info")).toHaveLength(5)
})

test("addSink returns a remover and flush runs every sink's flush", async () => {
  const { records, sink } = memory()
  const flushed = mock(async () => {})
  const log = createLogger({ sink: false })
  const remove = log.addSink({ ...sink, flush: flushed })
  log.info("a")
  await log.flush()
  remove()
  log.info("b")
  expect(records.map((record) => record.msg)).toEqual(["a"])
  expect(flushed).toHaveBeenCalledTimes(1)
})

test("fields and bindings are redacted before a sink sees them", () => {
  const { records, sink } = memory()
  const log = createLogger({ sink, redact: ["ssn"] })
  log.child({ token: "t" }).info("m", { user: { password: "p", name: "n" }, SSN: "1" })
  expect(records[0]!.bindings).toEqual({ token: "[redacted]" })
  expect(records[0]!.fields).toEqual({ user: { password: "[redacted]", name: "n" }, SSN: "[redacted]" })
})

test("a level the logger does not know throws a coded error from createLogger and setLevel", () => {
  expect(() => createLogger({ level: "loud" as "info" })).toThrow(/^HAMUR_E2462 Unknown log level "loud"/)
  expect(() => createLogger().setLevel("loud" as "info")).toThrow(/^HAMUR_E2462 Unknown log level "loud"/)
})
