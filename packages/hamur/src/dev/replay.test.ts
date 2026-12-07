import { expect, test } from "bun:test"
import { addBuildLogSink, buildLogger, setBuildLogLevel, type LogRecord } from "../log/index.ts"
import { replay } from "./index.ts"

test("a runner's record reaches the sinks whatever the supervisor's level is, and the level comes back", () => {
  const seen: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void seen.push(record) })
  const before = setBuildLogLevel("warn")
  try {
    replay({ time: 1, level: "debug", msg: "GET /", bindings: { name: "hamur" } })
    expect(seen.map((record) => record.msg)).toEqual(["GET /"])
    expect(buildLogger().level).toBe("warn")
  } finally {
    setBuildLogLevel(before)
    remove()
  }
})
