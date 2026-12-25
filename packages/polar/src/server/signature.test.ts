import { describe, expect, test } from "bun:test"
import { signingKeys, verifyWebhook } from "./signature.ts"

const STANDARD = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"
const OLD = "polar_whs_an-older-secret"
const CHOSEN = "whsec_chosen by hand"
const ID = "msg_p5jXN8AQM9LWM0D4loKWxJek"
const SENT = 1614265330
const BODY = '{"test": 2432232314}'
/** The HMAC-SHA256 of the ID, the time and the body under each secret. */
const SIGNATURES = {
  [STANDARD]: "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
  [OLD]: "v1,etWzj5nX4m1NbP1/9DuuX4JrQXpZn7uOZlD77o2iXwI=",
  [CHOSEN]: "v1,M/m2li0KEgolak7OpZY+gABP87Xzo7s4EfwapucVp58=",
}
const UNSIGNED = "no secret of polar.webhookSecret signed it"

interface Sent {
  secrets?: string
  signature?: string
  body?: string
  /** Seconds the server's clock is after the time of the webhook. */
  age?: number
  without?: string
  timestamp?: string
}

const problem = async ({
  secrets = STANDARD,
  signature = SIGNATURES[STANDARD],
  body = BODY,
  age = 0,
  without,
  timestamp = String(SENT),
}: Sent = {}) => {
  const headers = new Headers({
    "webhook-id": ID,
    "webhook-timestamp": timestamp,
    "webhook-signature": signature,
  })
  if (without) headers.delete(without)
  const result = await verifyWebhook(
    headers,
    async () => new TextEncoder().encode(body),
    signingKeys(secrets),
    () => (SENT + age) * 1000,
  )
  return typeof result === "string" ? result : undefined
}

describe("a signature is taken", () => {
  test("of a whsec_ secret, whose key is base64", async () => {
    expect(await problem()).toBeUndefined()
  })

  test("of an older secret and of one the owner chose, whose keys are their UTF-8 bytes", async () => {
    expect(await problem({ secrets: OLD, signature: SIGNATURES[OLD] })).toBeUndefined()
    expect(await problem({ secrets: CHOSEN, signature: SIGNATURES[CHOSEN] })).toBeUndefined()
  })

  test("of any secret of a list of eight", async () => {
    expect(await problem({ secrets: `${OLD}, ${STANDARD}` })).toBeUndefined()
    expect(await problem({ secrets: `${STANDARD},${OLD}`, signature: SIGNATURES[OLD] })).toBeUndefined()
    const others = Array.from({ length: 7 }, (_, index) => `other-${index}`)
    expect(await problem({ secrets: [...others, STANDARD].join() })).toBeUndefined()
    expect(await problem({ secrets: [...others, "other-8", STANDARD].join() })).toBe(UNSIGNED)
  })

  test("beside others in one header", async () => {
    expect(await problem({ signature: `v1a,abc v1,${btoa("short")} ${SIGNATURES[STANDARD]}` })).toBeUndefined()
  })
})

describe("a webhook is refused", () => {
  test("with another secret, a changed byte or a changed time", async () => {
    expect(await problem({ secrets: OLD })).toBe(UNSIGNED)
    expect(await problem({ body: BODY.replace("4", "5") })).toBe(UNSIGNED)
    expect(await problem({ timestamp: String(SENT + 1) })).toBe(UNSIGNED)
  })

  test("without one of its headers, or with one that cannot be read", async () => {
    for (const without of ["webhook-id", "webhook-timestamp", "webhook-signature"])
      expect(await problem({ without }), without).toBe(UNSIGNED)
    for (const signature of ["", "v1,", "v1,%%%", SIGNATURES[STANDARD].replace("v1,", "v2,")])
      expect(await problem({ signature }), signature).toBe(UNSIGNED)
    for (const timestamp of ["soon", "-1614265330", "1614265330.5"])
      expect(await problem({ timestamp }), timestamp).toBe(UNSIGNED)
  })

  test("more than 5 minutes old or ahead", async () => {
    expect(await problem({ age: 300 })).toBeUndefined()
    expect(await problem({ age: 301 })).toBe("it is 301 s old")
    expect(await problem({ age: -300 })).toBeUndefined()
    expect(await problem({ age: -301 })).toBe("it is 301 s ahead of the server's clock")
  })

  test("when the secret is empty, whose key anyone knows", async () => {
    for (const secrets of ["", " , ", "whsec_"]) expect(signingKeys(secrets)).toEqual([])
    expect(await problem({ secrets: "whsec_" })).toBe(UNSIGNED)
  })
})
