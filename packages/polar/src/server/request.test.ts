import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from "bun:test"
import { isHamurError } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import { setEnvValues } from "../../../hamur/src/runtime/env.ts"
import { readState } from "./read-state.ts"
import {
  callPolar,
  PolarRefusedError,
  requestPolar,
  shownPath,
  type PolarAccess,
  type PolarDeps,
  type PolarMethod,
  type PolarRequestOptions,
} from "./request.ts"

const TOKEN = "polar_oat_s3cret"
const SANDBOX: PolarAccess = { server: "sandbox", accessToken: { "~env": "POLAR_ACCESS_TOKEN" } }
const EMAIL = "ada@example.com"
const CHECKOUT_URL = "https://sandbox.polar.sh/checkout/polar_c_s3cret"

type Step = Response | Error | "silence"

/** Polar's side of the test: one step for each request, and a clock that only the waits move. */
function polar(...steps: Step[]) {
  const sent: Array<{ url: string; init: RequestInit }> = []
  const waits: number[] = []
  const limits: number[] = []
  let current = new AbortController()
  let clock = 0
  const deps: PolarDeps = {
    now: () => clock,
    timeout(ms) {
      limits.push(ms)
      current = new AbortController()
      return current.signal
    },
    async sleep(ms) {
      waits.push(ms)
      clock += ms
    },
    async fetch(url, init) {
      sent.push({ url, init })
      clock += 600
      const step = steps.shift()
      if (step === undefined) throw new Error("no answer is left for this request")
      if (step === "silence") {
        current.abort()
        throw current.signal.reason
      }
      if (step instanceof Error) throw step
      return step
    },
  }
  const call = (method: PolarMethod, path: string, options?: PolarRequestOptions, access = SANDBOX) =>
    callPolar(access, method, path, options, deps)
  const request = (method: PolarMethod, path: string, options?: PolarRequestOptions, access = SANDBOX) =>
    requestPolar(access, method, path, options, deps)
  return { call, request, sent, waits, limits, deps }
}

const answer = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "polar-version": "2027-01", ...headers },
  })
const failed = (status: number, headers?: Record<string, string>) =>
  answer(status, { error: "PolarFault", detail: `${EMAIL} ${CHECKOUT_URL}` }, headers)
const lost = () => Object.assign(new Error(`The socket was closed: ${CHECKOUT_URL}`), { code: "ECONNRESET" })

const text = (code: `HAMUR_E${number}`, message: string) => diagnostic({ code, message }, {})
const caught = (promise: Promise<unknown>): Promise<Error> =>
  promise.then(
    () => {
      throw new Error("the call did not fail")
    },
    (error: Error) => error,
  )

/** The error of a call without an answer: a 503 that says nothing more to the visitor. */
async function unavailable(promise: Promise<unknown>, problem: string): Promise<void> {
  const error = await caught(promise)
  expect(isHamurError(error, 503)).toBe(true)
  expect(error.message).toBe("Service Unavailable")
  expect((error.cause as Error).message).toBe(text("HAMUR_E7218", `Polar ${problem}`))
}

let logged: string[] = []
let spy: ReturnType<typeof spyOn>
beforeEach(() => {
  logged = []
  spy = spyOn(console, "error").mockImplementation((...line: unknown[]) => void logged.push(line.join(" ")))
  setEnvValues({ POLAR_ACCESS_TOKEN: TOKEN })
})
afterEach(() => {
  spy.mockRestore()
  setEnvValues({})
  setSystemTime()
})

describe("a request", () => {
  test("the portal list uses the member token only on that call", async () => {
    const { deps, call, sent } = polar(answer(200, {}), answer(200, {}))
    await callPolar(SANDBOX, "GET", "/v1/customer-portal/downloadables/", {}, deps, "member-token")
    await call("GET", "/v1/products/")
    expect(sent.map((s) => new Headers(s.init.headers).get("authorization"))).toEqual([
      "Bearer member-token",
      "Bearer " + TOKEN,
    ])
    expect(sent[0]!.url).not.toContain("member-token")
    expect(sent[0]!.init.redirect).toBe("manual")
  })
  test("path parameters stay one segment, metadata uses deepObject and CSV stays text", async () => {
    const csv = "id,total\na,42"
    const { request, sent } = polar(
      answer(200, {}),
      new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8" } }),
    )
    for (const id of ["", ".", "..", undefined])
      await expect(request("GET", "/v1/orders/{id}", { params: id === undefined ? {} : { id } })).rejects.toMatchObject(
        { code: "HAMUR_E7201" },
      )
    await request("GET", "/v1/customers/external/{external_id}", {
      params: { external_id: "../a?x#%" },
      query: { metadata: { x: ["a", "b"] }, limit: null },
    })
    expect(sent[0]!.url).toBe(
      "https://sandbox-api.polar.sh/v1/customers/external/..%2Fa%3Fx%23%25?metadata%5Bx%5D=a&metadata%5Bx%5D=b",
    )
    expect(await request("GET", "/v1/orders/export")).toBe(csv)
  })
  test("goes to the host of polar.server with the token and the version, follows no redirect and has 10 seconds", async () => {
    const { call, sent, limits } = polar(answer(200, { items: [] }), answer(200, { items: [] }))
    expect(await call("GET", "/v1/orders/")).toEqual({ ok: true, data: { items: [] }, at: undefined })
    await call("GET", "/v1/orders/", {}, { ...SANDBOX, server: "production" })
    expect(sent.map(({ url }) => url)).toEqual([
      "https://sandbox-api.polar.sh/v1/orders/",
      "https://api.polar.sh/v1/orders/",
    ])
    const headers = new Headers(sent[0]!.init.headers)
    expect(headers.get("authorization")).toBe(`Bearer ${TOKEN}`)
    expect(headers.get("polar-version")).toBe("2027-01")
    expect(headers.has("content-type")).toBe(false)
    expect(sent[0]!.init).toMatchObject({ method: "GET", redirect: "manual" })
    expect(sent[0]!.init.signal).toBeInstanceOf(AbortSignal)
    expect(limits).toEqual([10_000, 10_000])
  })

  test("sends query values, one parameter for each entry of a list, and a JSON body", async () => {
    const { request, sent } = polar(answer(200, {}), answer(201, { id: "c1" }))
    await request("GET", "/v1/products/", { query: { external_id: ["a&b", "c"], limit: 100, page: undefined } })
    expect(sent[0]!.url).toBe("https://sandbox-api.polar.sh/v1/products/?external_id=a%26b&external_id=c&limit=100")
    expect(await request("POST", "/v1/checkouts/", { body: { external_products: ["pro"] } })).toEqual({ id: "c1" })
    expect(sent[1]!.init.body).toBe('{"external_products":["pro"]}')
    expect(new Headers(sent[1]!.init.headers).get("content-type")).toBe("application/json")
  })

  test("an answer without a body is undefined, and one that is no JSON is no answer", async () => {
    const { request } = polar(answer(204), new Response("<html>", { status: 200 }))
    expect(await request("DELETE", "/v1/customers/external/u1")).toBeUndefined()
    await unavailable(request("GET", "/v1/orders/"), "answered 200 to GET /v1/orders/")
  })

  test("never leaves Polar's host", async () => {
    const { request, sent } = polar()
    for (const path of ["https://example.org/", "//example.org/", "/\\example.org/", "v1/orders/"])
      expect((await caught(request("GET", path))).message).toBe(
        text(
          "HAMUR_E7201",
          'polarRequest: path must be a path of Polar\'s API, such as "/v1/orders/" (got another address)',
        ),
      )
    expect(sent).toEqual([])
  })

  test("goes to the fake alone where it answers, once and without a token", async () => {
    const { call, request, sent } = polar()
    const asked: Request[] = []
    const fake = (...answers: Array<Response | undefined>): PolarAccess => ({
      server: "fake",
      async answer(request) {
        asked.push(request)
        return answers.shift()
      },
    })
    setEnvValues({})
    const date = "2026-12-23T10:00:05.123Z"
    const query = { external_id: ["a", "b"] }
    expect(await call("GET", "/v1/products/", { query }, fake(answer(200, { items: [] }, { date })))).toEqual({
      ok: true,
      data: { items: [] },
      at: new Date(date),
    })
    await request("POST", "/v1/checkouts/", { body: { a: 1 } }, fake(answer(201, {})))
    await unavailable(
      request("GET", "/v1/orders/", {}, fake(failed(503), answer(200, {}))),
      "answered 503 to GET /v1/orders/",
    )
    await unavailable(
      request("GET", "/v1/discounts/", {}, fake(undefined)),
      "is the fake in this run, which has no answer to GET /v1/discounts/. Use fakePolar.answer for this call",
    )
    expect(asked.map(({ method, url }) => `${method} ${url.replace(/^http:\/\/localhost/, "")}`)).toEqual([
      "GET /v1/products/?external_id=a&external_id=b",
      "POST /v1/checkouts/",
      "GET /v1/orders/",
      "GET /v1/discounts/",
    ])
    expect(await asked[1]!.json()).toEqual({ a: 1 })
    expect(sent).toEqual([])
  })
})

describe("repeats", () => {
  test("a GET is sent three times after a 429, a 5xx or a lost connection", async () => {
    const { request, sent, waits } = polar(failed(503), lost(), answer(200, { id: "o1" }))
    expect(await request("GET", "/v1/orders/o1")).toEqual({ id: "o1" })
    expect(sent).toHaveLength(3)
    expect(waits).toEqual([500, 1000])

    const limited = polar(failed(429), failed(500), failed(502), answer(200, {}))
    await unavailable(limited.request("GET", "/v1/orders/"), "answered 502 to GET /v1/orders/")
    expect(limited.sent).toHaveLength(3)
  })

  test("a refund is never posted twice even on a short rate limit", async () => {
    const limited = polar(failed(429), answer(201, {}))
    await unavailable(limited.request("POST", "/v1/refunds/", { body: {} }), "answered 429 to POST /v1/refunds/")
    expect(limited.sent).toHaveLength(1)
  })
  test("a write is sent again after a 429 only", async () => {
    const limited = polar(failed(429, { "retry-after": "2" }), answer(201, { id: "c1" }))
    expect(await limited.request("POST", "/v1/checkouts/", { body: {} })).toEqual({ id: "c1" })
    expect(limited.waits).toEqual([2000])

    const down = polar(failed(503))
    await unavailable(down.request("POST", "/v1/checkouts/", { body: {} }), "answered 503 to POST /v1/checkouts/")
    const cut = polar(lost())
    await unavailable(
      cut.request("PATCH", "/v1/subscriptions/s1", { body: {} }),
      "did not answer PATCH /v1/subscriptions/<id>",
    )
    expect([down.sent.length, cut.sent.length]).toEqual([1, 1])
  })

  test("an answer is dated before Polar began it, by the duration of the request that was answered alone", async () => {
    const { call } = polar(failed(503), answer(200, {}, { date: "Wed, 23 Dec 2026 10:00:05 GMT" }))
    expect((await call("GET", "/v1/orders/")).at).toEqual(new Date("2026-12-23T10:00:04.400Z"))
    expect((await polar(answer(200, {})).call("GET", "/v1/orders/")).at).toBeUndefined()
  })

  test("Retry-After is waited for up to 5 seconds, as seconds or a date, and a longer one fails at once", async () => {
    setSystemTime(new Date("2026-12-23T10:00:00Z"))
    const date = polar(failed(429, { "retry-after": "Wed, 23 Dec 2026 10:00:05 GMT" }), answer(200, {}))
    await date.request("GET", "/v1/orders/")
    expect(date.waits).toEqual([5000])

    const long = polar(failed(429, { "retry-after": "6" }))
    await unavailable(long.request("GET", "/v1/orders/"), "answered 429 to GET /v1/orders/")
    expect([long.sent.length, long.waits]).toEqual([1, []])
  })

  test("10 seconds without an answer end the call", async () => {
    const { request, sent } = polar("silence")
    await unavailable(request("GET", "/v1/orders/"), "did not answer GET /v1/orders/ in 10 s")
    expect(sent).toHaveLength(1)
  })
})

describe("a refusal", () => {
  test("a missing variable is HAMUR_E7211, before anything is sent", async () => {
    const { request, sent } = polar()
    for (const value of [undefined, ""]) {
      setEnvValues({ POLAR_ACCESS_TOKEN: value })
      expect((await caught(request("GET", "/v1/orders/"))).message).toBe(
        text("HAMUR_E7211", "polar.accessToken reads POLAR_ACCESS_TOKEN, which is not set"),
      )
    }
    expect(sent).toEqual([])
  })

  test("a token that cannot be a header is refused without being repeated", async () => {
    setEnvValues({ POLAR_ACCESS_TOKEN: "polar_oat s3cret" })
    expect((await caught(polar().request("GET", "/v1/orders/"))).message).toBe(
      text(
        "HAMUR_E7201",
        "polar.accessToken must be a token without spaces, of ASCII characters (got a text of 16 characters)",
      ),
    )
  })

  test("a 401 is HAMUR_E7214", async () => {
    const { request } = polar(answer(401, { error: "invalid_token", detail: EMAIL }))
    expect((await caught(request("GET", "/v1/orders/"))).message).toBe(
      text(
        "HAMUR_E7214",
        'Polar refused the access token (401); polar.server is "sandbox", and a token works only where it was made',
      ),
    )
  })

  test("a 403 for a missing scope is HAMUR_E7215, and any other 403 is the caller's", async () => {
    const scope = (value: string) =>
      answer(403, { error: "insufficient_scope" }, { "www-authenticate": `Bearer realm="polar", scope="${value}"` })
    const { call, request } = polar(
      scope("checkouts:write"),
      scope("orders:read orders:write"),
      answer(403, { error: "HostedPortalUnavailable", detail: "off" }),
    )
    expect((await caught(request("POST", "/v1/checkouts/", { body: {} }))).message).toBe(
      text("HAMUR_E7215", "Polar refused POST /v1/checkouts/ (403): the access token has no scope checkouts:write"),
    )
    expect((await caught(request("GET", "/v1/orders/"))).message).toBe(
      text(
        "HAMUR_E7215",
        "Polar refused GET /v1/orders/ (403): the access token has no scope orders:read or orders:write",
      ),
    )
    expect(await call("POST", "/v1/customer-sessions/", { body: {} })).toEqual({
      ok: false,
      status: 403,
      type: "HostedPortalUnavailable",
      detail: "off",
      at: undefined,
    })
  })

  test("a 404 without the pinned version is HAMUR_E7216, and one with it is the caller's", async () => {
    const missing = { error: "ResourceNotFound", detail: "Not found" }
    const path = "/v1/customers/external/u1/state"
    const known = polar(answer(404, missing))
    expect(await known.call("GET", path)).toEqual({
      ok: false,
      status: 404,
      type: "ResourceNotFound",
      detail: "Not found",
      at: undefined,
    })
    const removed = [
      answer(404, missing, { "polar-version": "2027-04" }),
      new Response(JSON.stringify(missing), { status: 404 }),
      new Response(JSON.stringify({ detail: "Not Found" }), { status: 404 }),
    ]
    for (const step of removed)
      expect((await caught(polar(step).call("GET", path))).message).toBe(
        text("HAMUR_E7216", "Polar no longer answers API version 2027-01; update @hamur/polar"),
      )
    const wrong = await caught(polar(answer(404, { detail: "Not Found" })).request("GET", "/v1/oders/"))
    expect(wrong).toMatchObject({ status: 404, type: undefined, message: "Polar refused GET /v1/oders/ (404)" })
    await expect(readState(SANDBOX, "u1", polar(answer(404, { detail: "Not Found" })).deps)).rejects.toThrow("(404)")
  })

  const invalid = (msg: string, ...loc: Array<string | number>) =>
    answer(422, { detail: [{ loc: ["body", ...loc], msg, type: "value_error", input: EMAIL }] })

  test.each([
    [
      "Product does not exist.",
      "HAMUR_E7217",
      `Polar's sandbox has no product "pro-monthly" on sale; give one that external ID: polar products update <id> --data '{{"external_id":"pro-monthly"}}'`,
    ],
    [
      "Product is archived.",
      "HAMUR_E7226",
      `Polar's sandbox has archived product "pro-monthly" and sells it no more; bring it back in Polar: polar products update <id> --data '{{"is_archived":false}}'`,
    ],
    [
      "Product is not recurring.",
      "HAMUR_E7227",
      `Polar's sandbox sells product "pro-monthly" once and not as a subscription; make a recurring product with that external ID in Polar, or take its interval out of polar.products`,
    ],
  ] as const)("a 422 that says %p of a product says how to correct it", async (msg, code, shown) => {
    const { request } = polar(invalid(msg, "external_products", 1), invalid(msg, "external_product_id"))
    const products = { external_products: ["handbook", "pro-monthly"] }
    expect((await caught(request("POST", "/v1/checkouts/", { body: products }))).message).toBe(text(code, shown))
    const plan = { external_product_id: "pro-monthly" }
    expect((await caught(request("PATCH", "/v1/subscriptions/s1", { body: plan }))).message).toBe(text(code, shown))
  })

  test("any other 422 is the caller's", async () => {
    const body = { external_products: ["pro-monthly"], customer_email: EMAIL }
    const { call } = polar(invalid("Invalid", "customer_email"), invalid("Invalid", "external_products", 0))
    for (let sent = 0; sent < 2; sent++)
      expect(await call("POST", "/v1/checkouts/", { body })).toMatchObject({ ok: false, status: 422 })
  })

  test("polarRequest throws a refusal as an error with its status, type and detail, and an outage as a 503", async () => {
    const refusals = [
      [402, "PaymentFailed"],
      [403, "HostedPortalUnavailable"],
      [404, "ResourceNotFound"],
      [409, "SubscriptionLocked"],
      [422, undefined],
    ] as const
    for (const [status, type] of refusals) {
      const detail = type ? `${EMAIL} ${CHECKOUT_URL}` : [{ loc: ["body", "amount"], msg: "Invalid", input: EMAIL }]
      const { request, sent } = polar(answer(status, { ...(type ? { error: type } : {}), detail }))
      const error = await caught(request("PATCH", "/v1/subscriptions/s1", { body: {} }))
      expect(error).toBeInstanceOf(PolarRefusedError)
      expect(isHamurError(error)).toBe(false)
      expect(error).toMatchObject({ name: "PolarRefusedError", status, type, detail })
      expect(error.message).toBe(
        `Polar refused PATCH /v1/subscriptions/<id> (${type ? `${status} ${type}` : String(status)})`,
      )
      expect(sent).toHaveLength(1)
    }
    expect(logged).toEqual([])
    await unavailable(
      polar(answer(307, undefined, { location: "/" })).request("GET", "/v1/orders"),
      "answered 307 to GET /v1/orders",
    )
  })
})

test("a path is shown without its query and its IDs", () => {
  expect(shownPath("/v1/customers/?email=ada@example.com")).toBe("/v1/customers/")
  expect(shownPath("/v1/customers/external/ada/state")).toBe("/v1/customers/external/<id>/state")
  expect(shownPath("/v1/customers/external/shop:42/members/ada")).toBe("/v1/customers/external/<id>/members/<id>")
  expect(shownPath("/v1/checkouts/client/polar_c_secret/confirm")).toBe("/v1/checkouts/client/<id>/confirm")
  expect(shownPath("/v1/webhooks/endpoints/7c0a1f0e-1111-4222-8333-444455556666/secret")).toBe(
    "/v1/webhooks/endpoints/<id>/secret",
  )
})

test("the log of a failed call holds the status and the type, and no token, body, email or address with a secret", async () => {
  const path = `/v1/customers/external/${EMAIL}/state`
  await caught(polar(failed(500)).request("POST", "/v1/checkouts/", { body: { customer_email: EMAIL } }))
  await caught(polar(lost(), lost(), lost()).request("GET", path, { query: { email: EMAIL } }))
  const refused = await caught(
    polar(answer(409, { error: `${EMAIL} is taken` })).request("PATCH", path, { body: { email: EMAIL } }),
  )
  expect(refused.message).toBe("Polar refused PATCH /v1/customers/external/<id>/state (409)")
  const records = logged.map((line) => JSON.parse(line) as Record<string, unknown>)
  expect(records.map(({ msg, status, error }) => ({ msg, status, error }))).toEqual([
    {
      msg: text("HAMUR_E7218", "Polar answered 500 to POST /v1/checkouts/"),
      status: 500,
      error: "PolarFault",
    },
    {
      msg: text("HAMUR_E7218", "Polar did not answer GET /v1/customers/external/<id>/state"),
      status: undefined,
      error: "ECONNRESET",
    },
  ])
  const all = logged.join("\n")
  for (const secret of [TOKEN, "s3cret", EMAIL, "customer_email", CHECKOUT_URL]) expect(all).not.toContain(secret)
})
