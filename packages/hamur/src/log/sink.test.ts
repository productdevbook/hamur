import { afterEach, expect, spyOn, test } from "bun:test"
import {
  addBuildLogSink,
  buildLogger,
  defineLogSink,
  setBuildDefaultSink,
  setBuildLogLevel,
  setBuildLogSink,
  type LogRecord,
} from "./index.ts"
import { REDACTED } from "./redact.ts"

afterEach(() => {
  setBuildLogSink(undefined)
  setBuildDefaultSink(undefined)
})

test("defineLogSink returns the factory it is given", () => {
  const factory = () => ({ write() {} })
  expect(defineLogSink(factory)).toBe(factory)
})

test("the factory gets the level, the format and the default sink, and the sink replaces it", () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    const seen: unknown[] = []
    const records: LogRecord[] = []
    setBuildLogSink(({ level, format, defaultSink }) => {
      seen.push({ level, format, hasDefault: defaultSink !== undefined })
      return { write: (record) => void records.push(record) }
    })
    buildLogger("c921").info("to the sink")
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ hasDefault: true })
    expect(records.map((record) => record.msg)).toEqual(["to the sink"])
    expect(log).not.toHaveBeenCalled()
  } finally {
    log.mockRestore()
  }
})

test("a sink that forwards to the default sink prints the same line the default would", () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    buildLogger("c921").info("plain")
    setBuildLogSink(({ defaultSink }) => ({ write: (record) => defaultSink?.write(record) }))
    buildLogger("c921").info("plain")
    expect(log).toHaveBeenCalledTimes(2)
    const [first, second] = log.mock.calls.map(([line]) => String(line))
    expect(second!.replace(/\d{2}:\d{2}:\d{2}(\.\d+)?/g, "T")).toBe(first!.replace(/\d{2}:\d{2}:\d{2}(\.\d+)?/g, "T"))
  } finally {
    log.mockRestore()
  }
})

test("redaction runs before the custom sink and sinks added with addBuildLogSink still get the record", () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  const records: LogRecord[] = []
  const added: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void added.push(record) })
  try {
    setBuildLogSink(() => ({ write: (record) => void records.push(record) }))
    buildLogger("c921").info("secret", { password: "hunter2", note: "ok" })
    expect(records[0]!.fields).toEqual({ password: REDACTED, note: "ok" })
    expect(added.map((record) => record.msg)).toEqual(["secret"])
  } finally {
    remove()
    log.mockRestore()
  }
})

test("setBuildLogSink(undefined) puts the default sink back and a flush reaches the custom one", async () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    let flushed = 0
    setBuildLogSink(() => ({ write() {}, flush: async () => void flushed++ }))
    await (buildLogger() as unknown as { flush(): Promise<void> }).flush()
    expect(flushed).toBe(1)
    setBuildLogSink(undefined)
    setBuildLogLevel("info")
    buildLogger("c921").info("back")
    expect(log).toHaveBeenCalledTimes(1)
  } finally {
    log.mockRestore()
  }
})

test("a custom sink that always throws is dropped alone: the default and added sinks keep getting records", () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const added: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void added.push(record) })
  try {
    setBuildLogSink(({ defaultSink }) => ({
      write(record) {
        defaultSink?.write(record)
        throw new Error("boom")
      },
    }))
    for (const n of [1, 2, 3]) buildLogger("c921").info("r" + n)
    log.mockClear()
    buildLogger("c921").info("r4")
    expect(log).toHaveBeenCalledTimes(1)
    expect(String(log.mock.calls[0]![0])).toContain("r4")
    expect(
      warn.mock.calls.some(([line]) => String(line).includes("A log sink threw 3 times and was removed: boom")),
    ).toBe(true)
    expect(added.map((record) => record.msg).filter((msg) => msg.startsWith("r"))).toEqual(["r1", "r2", "r3", "r4"])
  } finally {
    remove()
    log.mockRestore()
    warn.mockRestore()
  }
})

test("the CLI's default sink survives setBuildLogSink and a module sink that forwards reaches it", () => {
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    const cli: LogRecord[] = []
    setBuildDefaultSink(() => ({ write: (record) => void cli.push(record) }))
    buildLogger("c921").info("one")
    setBuildLogSink(({ defaultSink }) => ({ write: (record) => defaultSink?.write(record) }))
    buildLogger("c921").info("two")
    setBuildLogSink(undefined)
    buildLogger("c921").info("three")
    expect(cli.map((record) => record.msg)).toEqual(["one", "two", "three"])
    expect(log).not.toHaveBeenCalled()
    setBuildDefaultSink(undefined)
    buildLogger("c921").info("four")
    expect(log).toHaveBeenCalledTimes(1)
  } finally {
    log.mockRestore()
  }
})
