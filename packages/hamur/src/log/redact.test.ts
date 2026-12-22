import { expect, test } from "bun:test"
import { formatJson } from "./format.ts"
import type { LogFields } from "./logger.ts"
import { createRedactor, DEFAULT_REDACT } from "./redact.ts"
import { toWire } from "./wire.ts"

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

const recordOf = (fields: LogFields) => ({ time: 0, level: "info" as const, msg: "m", bindings: {}, fields })

test("what a line writes of a class instance, a toJSON, a getter, a cycle and an error is redacted", () => {
  class Account {
    name = "ada"
    password = "hunter2"
    keys = [{ apiKey: "hunter2" }]
  }
  class Session {
    #token = "hunter2"
    toJSON() {
      return { id: 1, token: this.#token }
    }
  }
  const cyclic: Record<string, unknown> = { secret: "hunter2" }
  cyclic.self = cyclic
  const account = new Account()
  const fields = {
    account,
    session: new Session(),
    lazy: {
      get auth() {
        return { token: "hunter2" }
      },
    },
    cyclic,
    failure: new Error("outer", { cause: Object.assign(new Error("inner"), { data: { password: "hunter2" } }) }),
  }
  const line = formatJson(recordOf(createRedactor().fields(fields)))
  expect(line).not.toContain("hunter2")
  expect(JSON.parse(line)).toMatchObject({
    account: { name: "ada", password: "[redacted]", keys: [{ apiKey: "[redacted]" }] },
    session: { id: 1, token: "[redacted]" },
    lazy: { auth: { token: "[redacted]" } },
    cyclic: { secret: "[redacted]", self: "[circular]" },
    failure: { type: "Error", message: "outer", cause: { message: "inner", data: { password: "[redacted]" } } },
  })
  expect(account.password).toBe("hunter2")
})

test("a thrown error's cause and a thrown object are redacted, and the copy keeps the stack", () => {
  const redactor = createRedactor()
  const cause = Object.assign(new Error("inner"), { data: { token: "hunter2" } })
  const error = new TypeError("outer", { cause })
  const out = redactor.error(error) as TypeError & { cause: { data: unknown } }
  expect(out).toBeInstanceOf(TypeError)
  expect(out.stack).toBe(error.stack!)
  expect(out.cause.data).toEqual({ token: "[redacted]" })
  expect(cause.data.token).toBe("hunter2")
  expect(redactor.error({ message: "m", password: "hunter2" })).toEqual({ message: "m", password: "[redacted]" })
  const given = redactor.fields(error as unknown as LogFields)
  expect(JSON.stringify(toWire(recordOf(given)))).not.toContain("hunter2")
})

test("values with nothing to redact are kept as they are, and one that throws when read is written as unreadable", () => {
  const redactor = createRedactor()
  const fields = {
    at: new Date(0),
    url: new URL("http://localhost/"),
    names: new Map([["a", 1]]),
    error: new Error("x"),
  }
  expect(redactor.fields(fields)).toBe(fields)
  const broken = {
    password: "hunter2",
    get id() {
      throw new Error("closed")
    },
  }
  expect(redactor.fields({ broken, ok: 1 })).toEqual({ broken: "[unreadable]", ok: 1 })
})
