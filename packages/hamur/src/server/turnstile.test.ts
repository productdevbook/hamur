import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import { createLogger, type LogRecord } from "../log/index.ts"
import { createEvent, type HamurEvent } from "./event.ts"
import { verifyTurnstile } from "./turnstile.ts"
import { setEnvValues } from "../runtime/env.ts"
import { env } from "../shared/env-ref.ts"

type Answer = { status?: number; body: unknown; location?: string }
let answer: Answer = { body: { success: true } }
let calls: Array<Record<string, unknown>> = []

const fake = Bun.serve({
  port: 0,
  async fetch(request) {
    calls.push((await request.json()) as Record<string, unknown>)
    if (answer.location)
      return new Response(null, { status: answer.status ?? 307, headers: { location: answer.location } })
    return typeof answer.body === "string"
      ? new Response(answer.body, { status: answer.status ?? 200 })
      : Response.json(answer.body, { status: answer.status ?? 200 })
  },
})
afterAll(() => void fake.stop(true))

const siteverifyURL = `http://127.0.0.1:${fake.port}/siteverify`

const eventFrom = (
  runtimeConfig?: Record<string, unknown>,
  extra: {
    address?: string
    requestIP?: { xForwardedFor?: boolean; trustedHops?: number }
    headers?: Record<string, string>
  } = {},
): HamurEvent =>
  createEvent(new Request("http://localhost/form", { headers: extra.headers }), {
    runtimeConfig,
    address: extra.address,
    requestIP: extra.requestIP,
  })

const configured = (extra?: Parameters<typeof eventFrom>[1]) =>
  eventFrom({ turnstileSecretKey: "1x-secret", public: {} }, extra)

const logged = () => {
  const records: LogRecord[] = []
  const telemetry = {
    logger: createLogger({ sink: { write: (record) => void records.push(record) } }),
    requestIdHeader: "x-request-id",
  }
  const event = createEvent(new Request("http://localhost/form"), {
    runtimeConfig: { turnstileSecretKey: "1x-secret", public: {} },
    telemetry,
  })
  return { event, warns: () => records.filter((record) => record.level === "warn") }
}

beforeEach(() => {
  answer = { body: { success: true } }
  calls = []
})

describe("verifyTurnstile", () => {
  test("a success answer maps to the result and posts secret, response, remoteip and an idempotency key", async () => {
    answer = {
      body: {
        success: true,
        hostname: "example.com",
        action: "login",
        challenge_ts: "2026-11-04T10:00:00Z",
        "error-codes": [],
      },
    }
    const result = await verifyTurnstile(configured({ address: "203.0.113.7" }), "tok-1", { siteverifyURL })
    expect(result).toEqual({
      success: true,
      errorCodes: [],
      hostname: "example.com",
      action: "login",
      challengeTs: "2026-11-04T10:00:00Z",
    })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ secret: "1x-secret", response: "tok-1", remoteip: "203.0.113.7" })
    expect(String(calls[0]!.idempotency_key)).toMatch(/^[0-9a-f-]{36}$/)
  })

  test("a failure answer maps its error codes", async () => {
    answer = { body: { success: false, "error-codes": ["invalid-input-response"] } }
    expect(await verifyTurnstile(configured(), "tok", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["invalid-input-response"],
    })
  })

  test("a refused connection returns internal-error and logs one warning", async () => {
    const { event, warns } = logged()
    expect(await verifyTurnstile(event, "tok", { siteverifyURL: "http://127.0.0.1:1/siteverify" })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
    expect(warns().map((record) => record.msg)).toEqual(["verifyTurnstile: the siteverify call failed"])
  })

  test("a call that never answers returns internal-error at the timeout", async () => {
    const silent = Bun.serve({ port: 0, fetch: () => new Promise<Response>(() => {}) })
    const original = AbortSignal.timeout
    AbortSignal.timeout = () => original.call(AbortSignal, 50)
    try {
      const { event, warns } = logged()
      expect(
        await verifyTurnstile(event, "tok", { siteverifyURL: `http://127.0.0.1:${silent.port}/siteverify` }),
      ).toEqual({ success: false, errorCodes: ["internal-error"] })
      expect(warns()).toHaveLength(1)
    } finally {
      AbortSignal.timeout = original
      await silent.stop(true)
    }
  })

  test("a 500 answer fails closed even with success true in its body", async () => {
    answer = { status: 500, body: { success: true } }
    const { event, warns } = logged()
    expect(await verifyTurnstile(event, "tok", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
    expect(warns()).toHaveLength(1)
  })

  test("a redirect is internal-error and the redirect target is never called", async () => {
    answer = { status: 307, body: null, location: `${siteverifyURL}/elsewhere` }
    expect(await verifyTurnstile(configured(), "tok", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
    expect(calls).toHaveLength(1)
  })

  test("an answer that is an array, null or a number returns internal-error", async () => {
    for (const body of [[], null, 7]) {
      answer = { body }
      expect(await verifyTurnstile(configured(), "tok", { siteverifyURL })).toEqual({
        success: false,
        errorCodes: ["internal-error"],
      })
    }
  })

  test("success false without error codes becomes internal-error", async () => {
    answer = { body: { success: false } }
    expect(await verifyTurnstile(configured(), "tok", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
  })

  test("idempotencyKey is sent as given", async () => {
    await verifyTurnstile(configured(), "tok", { siteverifyURL, idempotencyKey: "retry-1" })
    expect(calls[0]!.idempotency_key).toBe("retry-1")
  })

  test("an empty token returns internal-error before the secret is read", async () => {
    expect(await verifyTurnstile(eventFrom({ public: {} }), "", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
  })

  test("a secret that is empty, a number or a non-string config value throws its own error", async () => {
    await expect(verifyTurnstile(configured(), "tok", { siteverifyURL, secret: "" })).rejects.toThrow(
      "HAMUR_E2329 verifyTurnstile secret must not be empty",
    )
    await expect(
      verifyTurnstile(configured(), "tok", { siteverifyURL, secret: 123 as unknown as string }),
    ).rejects.toThrow('verifyTurnstile secret must be a string or env("NAME")')
    await expect(
      verifyTurnstile(eventFrom({ turnstileSecretKey: 42, public: {} }), "tok", { siteverifyURL }),
    ).rejects.toThrow(
      "HAMUR_E2328 verifyTurnstile reads runtimeConfig.turnstileSecretKey, which is a number, not a string",
    )
    setEnvValues({})
    await expect(verifyTurnstile(configured(), "tok", { siteverifyURL, secret: env("NOPE") })).rejects.toThrow(
      'verifyTurnstile secret reads env "NOPE", which is not set',
    )
    expect(calls).toHaveLength(0)
  })

  test("a body that is not JSON returns internal-error", async () => {
    answer = { status: 502, body: "<html>bad gateway</html>" }
    expect(await verifyTurnstile(configured(), "tok", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
  })

  test("a missing secret throws without a call", async () => {
    await expect(verifyTurnstile(eventFrom({ public: {} }), "tok", { siteverifyURL })).rejects.toThrow(
      "HAMUR_E2327 verifyTurnstile needs runtimeConfig.turnstileSecretKey",
    )
    expect(calls).toHaveLength(0)
  })

  test('the secret option takes the text or env("NAME")', async () => {
    await verifyTurnstile(eventFrom({ public: {} }), "tok", { siteverifyURL, secret: "literal-secret" })
    setEnvValues({ OTHER: "from-env" })
    await verifyTurnstile(eventFrom({ public: {} }), "tok", { siteverifyURL, secret: env("OTHER") })
    expect(calls.map((call) => call.secret)).toEqual(["literal-secret", "from-env"])
  })

  test("an empty token and one over 2048 characters return internal-error without a call; 2048 passes", async () => {
    const event = configured()
    expect(await verifyTurnstile(event, "", { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
    expect(await verifyTurnstile(event, "a".repeat(2049), { siteverifyURL })).toEqual({
      success: false,
      errorCodes: ["internal-error"],
    })
    expect(calls).toHaveLength(0)
    expect((await verifyTurnstile(event, "a".repeat(2048), { siteverifyURL })).success).toBe(true)
    expect(calls).toHaveLength(1)
  })

  test("an action mismatch returns success false with action-mismatch; a match passes", async () => {
    answer = { body: { success: true, action: "signup", hostname: "example.com" } }
    const mismatch = await verifyTurnstile(configured(), "tok", { siteverifyURL, action: "login" })
    expect([mismatch.success, mismatch.errorCodes]).toEqual([false, ["action-mismatch"]])
    expect((await verifyTurnstile(configured(), "tok", { siteverifyURL, action: "signup" })).success).toBe(true)
  })

  test("a hostname mismatch returns hostname-mismatch; case is ignored", async () => {
    answer = { body: { success: true, hostname: "Example.com" } }
    const mismatch = await verifyTurnstile(configured(), "tok", { siteverifyURL, hostname: "other.com" })
    expect([mismatch.success, mismatch.errorCodes]).toEqual([false, ["hostname-mismatch"]])
    expect((await verifyTurnstile(configured(), "tok", { siteverifyURL, hostname: "example.COM" })).success).toBe(true)
  })

  test("an action option and a missing action in the answer is a mismatch", async () => {
    answer = { body: { success: true } }
    expect((await verifyTurnstile(configured(), "tok", { siteverifyURL, action: "login" })).errorCodes).toEqual([
      "action-mismatch",
    ])
  })

  test("remoteip follows server.requestIP", async () => {
    const requestIP = { xForwardedFor: true, trustedHops: 2 } as const
    await verifyTurnstile(
      configured({
        address: "10.0.0.9",
        requestIP,
        headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.5, 10.0.0.3" },
      }),
      "tok",
      { siteverifyURL },
    )
    await verifyTurnstile(configured({ address: "10.0.0.9", headers: { "x-forwarded-for": "198.51.100.1" } }), "tok", {
      siteverifyURL,
    })
    expect(calls.map((call) => call.remoteip)).toEqual(["203.0.113.5", "10.0.0.9"])
  })
})
