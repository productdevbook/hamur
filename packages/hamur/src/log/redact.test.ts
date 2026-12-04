import { expect, test } from "bun:test"
import { createRedactor, DEFAULT_REDACT } from "./redact.ts"

test("listed names and the four suffixes are redacted at any depth; tokens and author are kept", () => {
  const redactor = createRedactor()
  const fields = {
    authorization: "Bearer x",
    "Set-Cookie": "a=b",
    api_key: "k",
    apiKey: "k",
    clientSecret: "s",
    sessionToken: "t",
    db: { host: "h", password: "p" },
    list: [{ refresh_token: "r" }],
    tokens: 3,
    author: "ada",
  }
  expect(redactor.fields(fields)).toEqual({
    authorization: "[redacted]",
    "Set-Cookie": "[redacted]",
    api_key: "[redacted]",
    apiKey: "[redacted]",
    clientSecret: "[redacted]",
    sessionToken: "[redacted]",
    db: { host: "h", password: "[redacted]" },
    list: [{ refresh_token: "[redacted]" }],
    tokens: 3,
    author: "ada",
  })
  expect(fields.db.password).toBe("p")
})

test("err.data keys are redacted on a copy that is still the same kind of error", () => {
  const redactor = createRedactor()
  const error = Object.assign(new TypeError("bad"), { data: { token: "t", id: 1 } })
  const out = redactor.error(error) as TypeError & { data: unknown }
  expect(out).toBeInstanceOf(TypeError)
  expect(out.message).toBe("bad")
  expect(out.data).toEqual({ token: "[redacted]", id: 1 })
  expect(error.data.token).toBe("t")
  const clean = new Error("x")
  expect(redactor.error(clean)).toBe(clean)
})

test("server.logRedact adds names, normalised; the defaults stay", () => {
  const redactor = createRedactor(["ssn"])
  expect(redactor.fields({ SSN: 1, s_s_n: 2, "s-sn": 3, ssnx: 4, password: 5 })).toEqual({
    SSN: "[redacted]",
    s_s_n: "[redacted]",
    "s-sn": "[redacted]",
    ssnx: 4,
    password: "[redacted]",
  })
  const empty = createRedactor([])
  for (const name of DEFAULT_REDACT) expect(empty.test(name)).toBe(true)
})

test("fields with nothing to redact come back as the same object; a cycle does not loop", () => {
  const redactor = createRedactor()
  const fields = { a: { b: [1, 2] } }
  expect(redactor.fields(fields)).toBe(fields)
  const cyclic: Record<string, unknown> = { secret: "s" }
  cyclic.self = cyclic
  const out = redactor.fields(cyclic)
  expect(out.secret).toBe("[redacted]")
})
