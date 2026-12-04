import { expect, test } from "bun:test"
import { createRedactor, type DevSpan } from "hamur/kit"
import { spansAnswer, traceOf } from "./timeline.ts"

const TRACE = "0123456789abcdef0123456789abcdef"

test("traceOf takes a 32-character hex trace id and says what is wrong with anything else", () => {
  expect(traceOf({ trace: TRACE })).toBe(TRACE)
  expect(() => traceOf(undefined)).toThrow("The trace query parameter is missing")
  expect(() => traceOf({ trace: null })).toThrow("The trace query parameter is missing")
  expect(() => traceOf({ trace: "" })).toThrow("The trace query parameter is missing")
  expect(() => traceOf({ trace: "../etc" })).toThrow("The trace query parameter must be a 32-character hex trace id")
  expect(() => traceOf({ trace: TRACE.toUpperCase() })).toThrow(
    "The trace query parameter must be a 32-character hex trace id",
  )
})

test("spansAnswer keeps the ids, times and status, drops event attributes, and redacts attributes by the redactor's rule", () => {
  const span: DevSpan = {
    traceId: TRACE,
    spanId: "aaaaaaaaaaaaaaaa",
    parentSpanId: "bbbbbbbbbbbbbbbb",
    name: "GET /api/timeline",
    kind: "server",
    startTime: 10,
    endTime: 14,
    attributes: { "url.path": "/api/timeline", "app.api_token": "secret-value", authorization: "Bearer x" },
    events: [{ name: "exception", time: 12, attributes: { "exception.stacktrace": "at /home/user/app.ts" } }],
    status: { code: "error", message: "boom" },
  }
  const [row] = spansAnswer([span], createRedactor())
  expect(row).toEqual({
    traceId: TRACE,
    spanId: "aaaaaaaaaaaaaaaa",
    parentSpanId: "bbbbbbbbbbbbbbbb",
    name: "GET /api/timeline",
    kind: "server",
    startTime: 10,
    endTime: 14,
    status: { code: "error", message: "boom" },
    attributes: { "url.path": "/api/timeline", "app.api_token": "[redacted]", authorization: "[redacted]" },
    events: [{ name: "exception", time: 12 }],
  })
})
