import { expect, test } from "bun:test"
import { isRefusedMethod, notImplemented } from "./refused-method.ts"

test("CONNECT, TRACE and TRACK are refused in any case, and no other method is", () => {
  for (const method of ["CONNECT", "TRACE", "TRACK", "connect", "Trace", "tRaCk"])
    expect([method, isRefusedMethod(method)]).toEqual([method, true])
  for (const method of ["GET", "HEAD", "OPTIONS", "QUERY", "BREW", "TRACER", "RETRACE", ""])
    expect([method, isRefusedMethod(method)]).toEqual([method, false])
})

test("the answer is a plain-text 501 with no other header", async () => {
  const response = notImplemented()
  expect(response.status).toBe(501)
  expect([...response.headers]).toEqual([["content-type", "text/plain; charset=utf-8"]])
  expect(await response.text()).toBe("Not Implemented")
})
