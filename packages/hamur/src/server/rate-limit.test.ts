import { afterEach, describe, expect, setSystemTime, test } from "bun:test"
import { createLogger, type LogRecord } from "../log/index.ts"
import { createEvent, eventInternals, type CreateEventOptions, type HamurEvent } from "./event.ts"
import { getRequestFingerprint } from "./fingerprint.ts"
import { limitByRule, rateLimit, type RateLimitKey, type RateLimitOptions } from "./rate-limit.ts"
import type { SiteConfig } from "../shared/site.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, useStorage } from "./storage/index.ts"
import { getRequestIP } from "./utils.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

let mount = 0
afterEach(() => void setSystemTime())

const freshMount = () => {
  const name = `rate-limit-test-${++mount}`
  mountStorage(name, memoryDriver())
  return name
}

const eventFrom = (options: CreateEventOptions & { headers?: Record<string, string> } = {}): HamurEvent =>
  createEvent(new Request("http://localhost/login", { headers: options.headers }), options)

async function outcome(step: ReturnType<typeof rateLimit>, event: HamurEvent, input?: unknown) {
  try {
    await step({ event, input, context: {}, next: async () => undefined })
    return { status: 200, headers: Object.fromEntries(event.response.headers) }
  } catch (error) {
    return {
      status: (error as { status?: number }).status,
      message: (error as Error).message,
      headers: Object.fromEntries(event.response.headers),
    }
  }
}

const limited = (options: Omit<RateLimitOptions, "storage">) => {
  const storage = freshMount()
  return { step: rateLimit({ ...options, storage }), storage }
}

describe("rateLimit", () => {
  test("the 6th request in a window of limit 5 answers 429 with Retry-After and the three RateLimit headers", async () => {
    setSystemTime(new Date(120_000))
    const { step } = limited({ limit: 5, window: 60 })
    const remaining: string[] = []
    for (let i = 0; i < 5; i++) {
      const answer = await outcome(step, eventFrom({ address: "203.0.113.1" }))
      expect(answer.status).toBe(200)
      expect(answer.headers["ratelimit-limit"]).toBe("5")
      expect(answer.headers["ratelimit-reset"]).toBe("60")
      expect(answer.headers["retry-after"]).toBeUndefined()
      remaining.push(answer.headers["ratelimit-remaining"]!)
    }
    expect(remaining).toEqual(["4", "3", "2", "1", "0"])
    setSystemTime(new Date(135_500))
    const refused = await outcome(step, eventFrom({ address: "203.0.113.1" }))
    expect([refused.status, refused.message]).toEqual([429, "Too Many Requests"])
    expect(refused.headers).toMatchObject({
      "retry-after": "45",
      "ratelimit-limit": "5",
      "ratelimit-remaining": "0",
      "ratelimit-reset": "45",
    })
  })

  test("two addresses count apart", async () => {
    const { step } = limited({ limit: 2, window: 60 })
    for (let i = 0; i < 2; i++) expect((await outcome(step, eventFrom({ address: "203.0.113.1" }))).status).toBe(200)
    expect((await outcome(step, eventFrom({ address: "203.0.113.1" }))).status).toBe(429)
    expect((await outcome(step, eventFrom({ address: "203.0.113.2" }))).status).toBe(200)
    expect((await outcome(step, eventFrom({ address: "2001:db8::1" }))).status).toBe(200)
  })

  test("the addresses of one IPv6 /64 count as one under each key, an IPv4 address and its IPv4-mapped form too", async () => {
    const keys: RateLimitKey[] = [
      "ip",
      "fingerprint",
      async ({ event }) => `${await getRequestFingerprint(event)}|ada@example.com`,
    ]
    for (const key of keys) {
      const { step } = limited({ limit: 1, window: 60, key })
      const from = async (address: string) => (await outcome(step, eventFrom({ address }))).status
      expect(await from("2001:db8:1:2::1")).toBe(200)
      expect(await from("2001:db8:1:2::2")).toBe(429)
      expect(await from("[2001:DB8:1:2:a:b:c:d%eth0]")).toBe(429)
      expect(await from("2001:db8:1:3::1")).toBe(200)
      expect(await from("203.0.113.1")).toBe(200)
      expect(await from("::ffff:203.0.113.1")).toBe(429)
      expect(await from("::ffff:203.0.113.2")).toBe(200)
    }
  })

  test("the window resets after window seconds, at floor(now / window) · window", async () => {
    setSystemTime(new Date(100_000))
    const { step } = limited({ limit: 1, window: 30 })
    const at = (ms: number) => (setSystemTime(new Date(ms)), outcome(step, eventFrom({ address: "203.0.113.1" })))
    expect((await at(100_000)).status).toBe(200)
    const refused = await at(119_999)
    expect([refused.status, refused.headers["retry-after"]]).toEqual([429, "1"])
    expect((await at(120_000)).status).toBe(200)
    expect((await at(149_000)).status).toBe(429)
    expect((await at(150_000)).status).toBe(200)
  })

  test("server.requestIP with trustedHops 2 keys on the second-last x-forwarded-for entry", async () => {
    const { step } = limited({ limit: 1, window: 60 })
    const requestIP = { xForwardedFor: true, trustedHops: 2 }
    const via = (forwarded: string) =>
      eventFrom({ address: "10.0.0.9", requestIP, headers: { "x-forwarded-for": forwarded } })
    expect(getRequestIP(via("198.51.100.7, 203.0.113.5, 10.0.0.1"))).toBe("203.0.113.5")
    expect(getRequestIP(via("198.51.100.7, 203.0.113.5, 10.0.0.1"), {})).toBe("10.0.0.9")
    expect((await outcome(step, via("198.51.100.7, 203.0.113.5, 10.0.0.1"))).status).toBe(200)
    expect((await outcome(step, via("1.1.1.1, 203.0.113.5, 10.0.0.2"))).status).toBe(429)
    expect((await outcome(step, via("198.51.100.7, 203.0.113.6, 10.0.0.1"))).status).toBe(200)
  })

  test("a function key gets the event and the input; the key text is hashed before it is a storage key", async () => {
    const { step, storage } = limited({
      limit: 1,
      window: 60,
      key: ({ event, input }) => `${getRequestIP(event)}|${(input as { email: string }).email}`,
    })
    expect((await outcome(step, eventFrom({ address: "203.0.113.1" }), { email: "ada@example.com" })).status).toBe(200)
    expect((await outcome(step, eventFrom({ address: "203.0.113.1" }), { email: "ada@example.com" })).status).toBe(429)
    expect((await outcome(step, eventFrom({ address: "203.0.113.1" }), { email: "bob@example.com" })).status).toBe(200)
    const keys = await useStorage(storage).getKeys()
    expect(keys).toHaveLength(2)
    for (const key of keys) {
      expect(key).toMatch(/^[0-9a-f]{32}:\d+$/)
      expect(key).not.toContain("example")
    }
  })

  test("a key function that does not return a string is an error, not a pass", async () => {
    const { step } = limited({ limit: 1, window: 60, key: () => 1 as unknown as string })
    const answer = await outcome(step, eventFrom({ address: "203.0.113.1" }))
    expect(answer.message).toBe(
      new DiagnosticError("HAMUR_E2326", "rateLimit key must return a string (got number)").message,
    )
  })

  test("steps with another limit or window count apart", async () => {
    const storage = freshMount()
    const login = rateLimit({ limit: 1, window: 60, storage })
    const api = rateLimit({ limit: 3, window: 60, storage })
    expect((await outcome(login, eventFrom({ address: "203.0.113.1" }))).status).toBe(200)
    for (let i = 0; i < 3; i++) expect((await outcome(api, eventFrom({ address: "203.0.113.1" }))).status).toBe(200)
    expect((await outcome(login, eventFrom({ address: "203.0.113.1" }))).status).toBe(429)
    expect((await outcome(api, eventFrom({ address: "203.0.113.1" }))).status).toBe(429)
  })

  test("the default mount is ratelimit", async () => {
    mountStorage("ratelimit", memoryDriver())
    await outcome(rateLimit({ limit: 1, window: 60 }), eventFrom({ address: "203.0.113.1" }))
    expect(await useStorage("ratelimit").getKeys()).toHaveLength(1)
  })

  test("each range is checked where the step is made, with its message", () => {
    const made = (options: unknown) => () => rateLimit(options as RateLimitOptions)
    for (const limit of [0, -1, 1.5, 1_000_001, Number.NaN, Infinity, "5", undefined])
      expect(made({ limit, window: 60 })).toThrow(
        new DiagnosticError("HAMUR_E2323", "rateLimit limit must be an integer from 1 to 1000000"),
      )
    for (const window of [0, 86_401, 0.5, "60", undefined])
      expect(made({ limit: 5, window })).toThrow(
        new DiagnosticError("HAMUR_E2323", "rateLimit window must be an integer of seconds from 1 to 86400"),
      )
    expect(made({ limit: 1, window: 1 })).not.toThrow()
    expect(made({ limit: 1_000_000, window: 86_400 })).not.toThrow()
    expect(made({ limit: 5, window: 60, key: "session" })).toThrow(
      new DiagnosticError("HAMUR_E2324", 'rateLimit key must be "ip", "fingerprint" or a function'),
    )
    expect(made({ limit: 5, window: 60, storage: "" })).toThrow(
      new DiagnosticError("HAMUR_E2325", "rateLimit storage must be the name of a storage mount"),
    )
    expect(made(undefined)).toThrow(new DiagnosticError("HAMUR_E2322", "rateLimit needs { limit, window }"))
  })

  test('key "fingerprint" counts per getRequestFingerprint(event), the address by default', async () => {
    const { step } = limited({ limit: 1, window: 60, key: "fingerprint" })
    expect((await outcome(step, eventFrom({ address: "203.0.113.1", headers: { "user-agent": "a" } }))).status).toBe(
      200,
    )
    expect((await outcome(step, eventFrom({ address: "203.0.113.1", headers: { "user-agent": "b" } }))).status).toBe(
      429,
    )
    expect((await outcome(step, eventFrom({ address: "203.0.113.2" }))).status).toBe(200)
  })

  test('key "fingerprint" without an address does not log the "unknown" warning of the ip key', async () => {
    const { rateLimit: fresh, limitByRule } = (await import(
      `./rate-limit.ts?fingerprint=${Date.now()}`
    )) as typeof import("./rate-limit.ts")
    const records: LogRecord[] = []
    const telemetry = {
      logger: createLogger({ sink: { write: (record) => void records.push(record) } }),
      requestIdHeader: "x-request-id",
    }
    const storage = freshMount()
    mountStorage("ratelimit", memoryDriver())
    expect(
      (await outcome(fresh({ limit: 5, window: 60, key: "fingerprint", storage }), eventFrom({ telemetry }))).status,
    ).toBe(200)
    await limitByRule(eventFrom({ telemetry }), { limit: 5, window: 60, key: "fingerprint" }, "/login")
    expect(records.filter((record) => record.level === "warn")).toEqual([])
  })

  test('a request without an address counts under "unknown" and warns once per process', async () => {
    const { rateLimit: fresh } = (await import(
      `./rate-limit.ts?unknown=${Date.now()}`
    )) as typeof import("./rate-limit.ts")
    const records: LogRecord[] = []
    const telemetry = {
      logger: createLogger({ sink: { write: (record) => void records.push(record) } }),
      requestIdHeader: "x-request-id",
    }
    const step = fresh({ limit: 2, window: 60, storage: freshMount() })
    const anonymous = () => eventFrom({ telemetry })
    expect((await outcome(step, anonymous())).status).toBe(200)
    expect((await outcome(step, anonymous())).status).toBe(200)
    expect((await outcome(step, anonymous())).status).toBe(429)
    expect((await outcome(step, eventFrom({ telemetry, address: "203.0.113.1" }))).status).toBe(200)
    expect(records.filter((record) => record.level === "warn").map((record) => record.msg)).toEqual([
      diagnostic(
        "HAMUR_W2026",
        'rateLimit: a request has no client address; counting it under "unknown" (set server.requestIP)',
      ),
    ])
  })
})

test("the step counts a call by the request it was made for, and one made by no request only under a function key", async () => {
  const called = (client: HamurEvent | null) => {
    const event = eventFrom()
    eventInternals(event).client = client
    return event
  }
  const visitor = (address: string) => called(eventFrom({ address }))
  const { step } = limited({ limit: 1, window: 60 })
  expect((await outcome(step, visitor("203.0.113.1"))).status).toBe(200)
  expect((await outcome(step, visitor("203.0.113.2"))).status).toBe(200)
  expect((await outcome(step, eventFrom({ address: "203.0.113.1" }))).status).toBe(429)
  for (let i = 0; i < 3; i++) expect(await outcome(step, called(null))).toEqual({ status: 200, headers: {} })
  const { step: keyed } = limited({ limit: 1, window: 60, key: () => "all" })
  expect((await outcome(keyed, called(null))).status).toBe(200)
  expect((await outcome(keyed, called(null))).status).toBe(429)
})

describe("rateLimit with tenants", () => {
  const on = (tenant: string | null | undefined) => {
    const event = eventFrom({ address: "203.0.113.1" })
    if (tenant !== undefined) eventInternals(event).tenant = tenant === null ? null : ({ tenant } as SiteConfig)
    return event
  }

  test("one client counts apart on each tenant and on the base site, for the step and the route rule", async () => {
    const { step } = limited({ limit: 1, window: 60 })
    expect((await outcome(step, on("a"))).status).toBe(200)
    expect((await outcome(step, on("a"))).status).toBe(429)
    expect((await outcome(step, on("b"))).status).toBe(200)
    expect((await outcome(step, on(null))).status).toBe(200)
    expect((await outcome(step, on(null))).status).toBe(429)
    const storage = freshMount()
    const rule = (tenant: string) => limitByRule(on(tenant), { limit: 1, window: 60, storage } as never, "/login")
    await rule("a")
    await expect(rule("a")).rejects.toMatchObject({ status: 429 })
    await rule("b")
  })

  test("an app without tenants keeps its keys without a tenant", async () => {
    const { step } = limited({ limit: 1, window: 60 })
    expect((await outcome(step, on(undefined))).status).toBe(200)
    expect((await outcome(step, on(undefined))).status).toBe(429)
    expect((await outcome(step, on(null))).status).toBe(200)
  })
})
