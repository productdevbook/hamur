import { expect, test } from "bun:test"
import { createRedactor, REDACTED } from "hamur/kit"
import { CIRCULAR, holdsPlaceholder, MASKED, REDACTED_TEXT, TOO_DEEP } from "../mask.ts"
import { configAnswer, MAX_DEPTH, publicEdit, revealAnswer, serialize } from "./config.ts"

const redactor = createRedactor(["dbUrl"])

const server = {
  runtimeConfig: {
    public: {
      greeting: "hello",
      stripeToken: "pk_public_token",
      nested: { level: 1 },
      flags: [true],
      auth: { clientToken: "t", url: "/a" },
    },
    region: "eu-west",
    databaseUrl: "postgres://user:pw@db/app",
    apiSecret: "s3cr3t-api",
    dbUrl: "mysql://extra",
    mail: { host: "smtp.example", password: "mail-pw", ports: [25, 587] },
  },
}

class Store {
  size = 1
}

test("serialize writes functions, cycles, class instances and depth past the cap as text, and redacts the keys the redactor matches", () => {
  const cycle: Record<string, unknown> = { name: "root" }
  cycle.self = cycle
  let deep: Record<string, unknown> = { leaf: "end" }
  for (let i = 0; i < MAX_DEPTH + 2; i++) deep = { deep }
  const shared = { id: 1 }
  function setup() {}
  expect(
    serialize(
      {
        setup,
        arrow: () => {},
        cycle,
        twice: [shared, shared],
        store: new Store(),
        when: new Date("2026-11-26T00:00:00.000Z"),
        pattern: /a+/g,
        url: new URL("https://hamur.dev/x"),
        set: new Set([1, 2]),
        map: new Map<string, unknown>([
          ["a", 1],
          ["clientSecret", "x"],
        ]),
        big: 10n,
        nan: Number.NaN,
        gone: undefined,
        error: new TypeError("bad"),
        password: "pw",
        server: { metricsToken: "t", port: 3000 },
        rootDir: "/home/dev/app",
      },
      redactor,
    ),
  ).toEqual({
    setup: "[Function setup]",
    arrow: "[Function arrow]",
    cycle: { name: "root", self: CIRCULAR },
    twice: [{ id: 1 }, { id: 1 }],
    store: "[Store]",
    when: "2026-11-26T00:00:00.000Z",
    pattern: "/a+/g",
    url: "https://hamur.dev/x",
    set: [1, 2],
    map: [
      ["a", 1],
      ["clientSecret", "[redacted]"],
    ],
    big: "10n",
    nan: "NaN",
    error: "[TypeError: bad]",
    password: "[redacted]",
    server: { metricsToken: "[redacted]", port: 3000 },
    rootDir: "/home/dev/app",
  })
  expect(JSON.stringify(serialize({ deep }, redactor))).toContain(JSON.stringify(TOO_DEEP))
  expect(JSON.stringify(serialize({ deep }, redactor))).not.toContain("end")
})

test("api/config masks every private value and every redacted key; no secret is in the answer's JSON", () => {
  const options = {
    rootDir: "/app",
    dev: true,
    hooks: { "app:created": () => {} },
    runtimeConfig: { public: { greeting: "from file" }, databaseUrl: "postgres://file", authSecret: "file-secret" },
    server: { logRedact: ["dbUrl"] },
  }
  const answer = configAnswer(options, server, redactor)
  expect(answer.runtimeConfig).toEqual({
    public: {
      greeting: "hello",
      stripeToken: "[redacted]",
      nested: { level: 1 },
      flags: [true],
      auth: { clientToken: "[redacted]", url: "/a" },
    },
    private: {
      region: MASKED,
      databaseUrl: MASKED,
      apiSecret: "[redacted]",
      dbUrl: "[redacted]",
      mail: { host: MASKED, password: "[redacted]", ports: MASKED },
    },
  })
  expect(answer).not.toHaveProperty("appConfig")
  expect(answer.options).toEqual({
    rootDir: "/app",
    dev: true,
    hooks: { "app:created": "[Function app:created]" },
    runtimeConfig: { public: { greeting: "from file" }, databaseUrl: MASKED, authSecret: "[redacted]" },
    server: { logRedact: ["dbUrl"] },
  })
  const text = JSON.stringify(answer)
  for (const secret of [
    "pk_public_token",
    "eu-west",
    "postgres://",
    "s3cr3t-api",
    "mysql://extra",
    "smtp.example",
    "mail-pw",
    "587",
    "app-token",
    "file-secret",
  ])
    expect(text).not.toContain(secret)
})

test("reveal answers one private value by its dot path; redacted keys stay redacted and public or unknown paths are refused", () => {
  expect(revealAnswer(server, "databaseUrl", redactor)).toEqual({ value: "postgres://user:pw@db/app" })
  expect(revealAnswer(server, "mail.host", redactor)).toEqual({ value: "smtp.example" })
  expect(revealAnswer(server, "mail.ports", redactor)).toEqual({ value: [25, 587] })
  expect(revealAnswer(server, "mail", redactor)).toEqual({
    value: { host: "smtp.example", password: "[redacted]", ports: [25, 587] },
  })
  expect(revealAnswer(server, "apiSecret", redactor)).toEqual({ value: "[redacted]" })
  expect(revealAnswer(server, "mail.password", redactor)).toEqual({ value: "[redacted]" })
  expect(revealAnswer(server, "dbUrl", redactor)).toEqual({ value: "[redacted]" })
  expect(() => revealAnswer(server, "public.greeting", redactor)).toThrow(
    'Reveal takes the dot path of a private runtime config value (got "public.greeting")',
  )
  expect(() => revealAnswer(server, "", redactor)).toThrow(
    'Reveal takes the dot path of a private runtime config value (got "")',
  )
  expect(() => revealAnswer(server, "missing", redactor)).toThrow('No private runtime config value at "missing"')
  expect(() => revealAnswer(server, "region.length", redactor)).toThrow(
    'No private runtime config value at "region.length"',
  )
  expect(() => revealAnswer(server, "__proto__", redactor)).toThrow('No private runtime config value at "__proto__"')
})

test("an edit names a key runtimeConfig.public already has; private and other paths are refused", () => {
  expect(publicEdit(server, { path: "public.greeting", value: "bonjour" }, redactor)).toEqual({
    path: "public.greeting",
    value: "bonjour",
  })
  expect(publicEdit(server, { path: "public.nested.level", value: 2 }, redactor)).toEqual({
    path: "public.nested.level",
    value: 2,
  })
  expect(publicEdit(server, { path: "public.nested", value: { level: 3 } }, redactor)).toEqual({
    path: "public.nested",
    value: { level: 3 },
  })
  expect(() => publicEdit(server, { path: "apiSecret", value: "x" }, redactor)).toThrow(
    'Only runtimeConfig.public values can be edited (got "apiSecret")',
  )
  expect(() => publicEdit(server, { path: "region", value: "x" }, redactor)).toThrow(
    'Only runtimeConfig.public values can be edited (got "region")',
  )
  expect(() => publicEdit(server, { path: "app.baseURL", value: "/" }, redactor)).toThrow(
    'Only runtimeConfig.public values can be edited (got "app.baseURL")',
  )
  expect(() => publicEdit(server, undefined, redactor)).toThrow(
    "Only runtimeConfig.public values can be edited (got undefined)",
  )
  expect(() => publicEdit(server, { path: "public.greeting" }, redactor)).toThrow(
    'The edit of "public.greeting" needs a value',
  )
  expect(() => publicEdit(server, { path: "public.missing", value: 1 }, redactor)).toThrow(
    'runtimeConfig has no key "public.missing"',
  )
})

test("an edit may not write back a value the answer showed redacted or cut short", () => {
  let deep: Record<string, unknown> = { leaf: "end" }
  for (let i = 0; i < MAX_DEPTH; i++) deep = { deep }
  const withDeep = {
    ...server,
    runtimeConfig: { ...server.runtimeConfig, public: { ...server.runtimeConfig.public, deep } },
  }
  for (const path of ["public.stripeToken", "public.auth", "public.deep"])
    expect(() => publicEdit(withDeep, { path, value: path === "public.stripeToken" ? "x" : {} }, redactor)).toThrow(
      `runtimeConfig ${JSON.stringify(path)} is shown redacted or cut short, so it cannot be edited`,
    )
  expect(publicEdit(withDeep, { path: "public.auth.url", value: "/b" }, redactor)).toEqual({
    path: "public.auth.url",
    value: "/b",
  })
})

test("an edit keeps the current value's JSON type", () => {
  for (const [path, value, current, got] of [
    ["public.greeting", 1, "string", "number"],
    ["public.nested.level", "2", "number", "string"],
    ["public.nested.level", true, "number", "boolean"],
    ["public.nested", "x", "object", "string"],
    ["public.nested", [1], "object", "array"],
    ["public.flags", { a: 1 }, "array", "object"],
    ["public.greeting", null, "string", "null"],
  ] as const)
    expect(() => publicEdit(server, { path, value }, redactor)).toThrow(
      `The value of ${JSON.stringify(path)} must be ${current} like the current one (got ${got})`,
    )
})

test("the tab treats the serializer's placeholders, nested ones included, as read-only", () => {
  expect(REDACTED_TEXT).toBe(REDACTED)
  for (const value of [REDACTED, TOO_DEEP, CIRCULAR, "[Function setup]", "10n", { a: [1, { token: REDACTED }] }])
    expect(holdsPlaceholder(value)).toBe(true)
  for (const value of ["hello", "[other]", 10, null, { a: [1, "x"] }, MASKED])
    expect(holdsPlaceholder(value)).toBe(false)
})
