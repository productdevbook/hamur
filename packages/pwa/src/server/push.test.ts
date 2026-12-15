import { afterAll, afterEach, beforeAll, describe, expect, setSystemTime, test } from "bun:test"
import { toBase64Url } from "hamur/server/internal"
import { bytes, decryptPush, ecdhPrivateKey, readVapid, RFC, SUBSCRIPTION } from "../../test/push.ts"
import { encryptPayload, importPublicKey, MAX_PAYLOAD, RECORD_SIZE } from "./encrypt.ts"
import { generateVapidKeys, sendPush } from "./index.ts"
import type { DiagnosticError } from "hamur/server/internal"

const encoder = new TextEncoder()
const LOCAL = { allowInsecureEndpoint: true } as const

async function rfcReceiver() {
  return {
    publicKey: bytes(RFC.receiver.publicKey),
    key: (await importPublicKey(bytes(RFC.receiver.publicKey)))!,
    auth: bytes(RFC.auth),
  }
}

describe("RFC 8291 encryption", () => {
  test("RFC 8291 §5: the example's keys, salt and plaintext give exactly the example's body", async () => {
    const sender = {
      publicKey: bytes(RFC.sender.publicKey),
      privateKey: await ecdhPrivateKey(RFC.sender.privateKey, RFC.sender.publicKey),
    }
    const body = await encryptPayload(encoder.encode(RFC.plaintext), await rfcReceiver(), sender, bytes(RFC.salt))
    expect(body.length).toBe(144)
    expect(toBase64Url(body)).toBe(RFC.body)
  })

  test("the test's receiver, written from RFC 8291 §3.4 with HMAC alone, reads the example's body", async () => {
    const { text, rs, keyid } = await decryptPush(bytes(RFC.body))
    expect(text).toBe(RFC.plaintext)
    expect(rs).toBe(4096)
    expect(toBase64Url(keyid)).toBe(RFC.sender.publicKey)
  })

  test("a fresh sender key and salt per message: two bodies of one plaintext differ, both decrypt, the header is 86 bytes with rs 4096", async () => {
    const receiver = await rfcReceiver()
    const [first, second] = await Promise.all([1, 2].map(() => encryptPayload(encoder.encode("hello"), receiver)))
    expect(toBase64Url(first!.subarray(0, 16))).not.toBe(toBase64Url(second!.subarray(0, 16)))
    expect(toBase64Url(first!.subarray(21, 86))).not.toBe(toBase64Url(second!.subarray(21, 86)))
    for (const body of [first!, second!]) {
      expect(body.length).toBe(86 + 5 + 1 + 16)
      expect([body[20], body[21]]).toEqual([65, 4])
      const { text, rs } = await decryptPush(body)
      expect([text, rs]).toEqual(["hello", RECORD_SIZE])
    }
  })
})

describe("generateVapidKeys", () => {
  test("a P-256 pair in base64url without padding: the 65-byte uncompressed point and the 32-byte scalar, new each call", async () => {
    const [one, two] = await Promise.all([generateVapidKeys(), generateVapidKeys()])
    for (const keys of [one!, two!]) {
      expect(keys.publicKey).toMatch(/^[\w-]+$/)
      expect(keys.privateKey).toMatch(/^[\w-]+$/)
      expect(bytes(keys.publicKey).length).toBe(65)
      expect(bytes(keys.publicKey)[0]).toBe(4)
      expect(bytes(keys.privateKey).length).toBe(32)
    }
    expect(one!.privateKey).not.toBe(two!.privateKey)
  })
})

interface Seen {
  path: string
  headers: Record<string, string>
  body: Uint8Array<ArrayBuffer>
}

describe("sendPush against a push service", () => {
  const seen: Seen[] = []
  let server: ReturnType<typeof Bun.serve>
  let vapid: { subject: string; publicKey: string; privateKey: string }
  const subscription = (status: number) => ({ ...SUBSCRIPTION, endpoint: new URL(`/push/${status}`, server.url).href })

  beforeAll(async () => {
    vapid = { subject: "mailto:push@example.com", ...(await generateVapidKeys()) }
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(request) {
        const path = new URL(request.url).pathname
        seen.push({
          path,
          headers: Object.fromEntries(request.headers),
          body: new Uint8Array(await request.arrayBuffer()),
        })
        if (path === "/push/hang") return new Promise<Response>(() => {})
        const status = Number(path.split("/").at(-1))
        return new Response(null, { status, headers: status === 307 ? { location: "/push/201" } : {} })
      },
    })
  })
  afterAll(() => server.stop(true))
  afterEach(() => setSystemTime())

  test("201: the body decrypts with the subscription's private key, the headers carry ttl, urgency, topic and aes128gcm, and the VAPID JWT verifies", async () => {
    seen.length = 0
    const now = new Date("2026-11-04T12:00:00Z")
    setSystemTime(now)
    const before = now.getTime() / 1000
    expect(
      await sendPush(subscription(201), RFC.plaintext, { ...LOCAL, vapid, ttl: 60, urgency: "high", topic: "news" }),
    ).toEqual({ status: 201, gone: false })
    expect(seen).toHaveLength(1)
    const [{ path, headers, body }] = seen as [Seen]
    expect(path).toBe("/push/201")
    expect(headers).toMatchObject({
      ttl: "60",
      urgency: "high",
      topic: "news",
      "content-encoding": "aes128gcm",
      "content-type": "application/octet-stream",
    })
    expect((await decryptPush(body)).text).toBe(RFC.plaintext)
    const read = await readVapid(headers.authorization!)
    expect(read.verified).toBe(true)
    expect(read.k).toBe(vapid.publicKey)
    expect(read.signatureBytes).toBe(64)
    expect(read.header).toEqual({ alg: "ES256", typ: "JWT" })
    expect(read.claims).toMatchObject({ aud: server.url.origin, sub: "mailto:push@example.com" })
    const exp = read.claims.exp as number
    expect(exp - before).toBe(12 * 3600)
  })

  test("the JWT does not verify with another public key", async () => {
    seen.length = 0
    await sendPush(subscription(201), "x", { ...LOCAL, vapid })
    const other = await generateVapidKeys()
    const { authorization } = seen[0]!.headers
    const swapped = await readVapid(authorization!.replace(/k=[\w-]+$/, `k=${other.publicKey}`))
    expect(swapped.verified).toBe(false)
  })

  test("the defaults: ttl 86400, urgency normal, no topic; bytes are sent as they are", async () => {
    seen.length = 0
    await sendPush(subscription(201), Uint8Array.of(0, 1, 255), { ...LOCAL, vapid })
    const { headers, body } = seen[0]!
    expect(headers).toMatchObject({ ttl: "86400", urgency: "normal" })
    expect(headers.topic).toBeUndefined()
    expect(Array.from((await decryptPush(body)).plaintext)).toEqual([0, 1, 255])
  })

  test("null sends no body and no content-encoding", async () => {
    seen.length = 0
    expect(await sendPush(subscription(201), null, { ...LOCAL, vapid })).toEqual({ status: 201, gone: false })
    expect(seen[0]!.body.length).toBe(0)
    expect(seen[0]!.headers["content-encoding"]).toBeUndefined()
    expect((await readVapid(seen[0]!.headers.authorization!)).verified).toBe(true)
  })

  test("404 and 410 are gone; another status is returned, never thrown", async () => {
    const answers = []
    for (const status of [404, 410, 400, 413, 429, 500])
      answers.push(await sendPush(subscription(status), "x", { ...LOCAL, vapid }))
    expect(answers).toEqual([
      { status: 404, gone: true },
      { status: 410, gone: true },
      { status: 400, gone: false },
      { status: 413, gone: false },
      { status: 429, gone: false },
      { status: 500, gone: false },
    ])
  })

  test("3993 bytes fill the 4096-byte record; 3994 fail before any request", async () => {
    seen.length = 0
    await sendPush(subscription(201), "a".repeat(MAX_PAYLOAD), { ...LOCAL, vapid })
    expect(seen[0]!.body.length).toBe(4096)
    expect((await decryptPush(seen[0]!.body)).text).toBe("a".repeat(3993))
    await expect(sendPush(subscription(201), "a".repeat(5000), { ...LOCAL, vapid })).rejects.toThrow(
      "sendPush: the payload is 5000 bytes; a push message holds at most 3993",
    )
    await expect(sendPush(subscription(201), "ü".repeat(1997), { ...LOCAL, vapid })).rejects.toThrow(
      "sendPush: the payload is 3994 bytes; a push message holds at most 3993",
    )
    await expect(sendPush(subscription(201), "a".repeat(5000), { ...LOCAL, vapid })).rejects.toMatchObject({
      code: "HAMUR_E6209",
    })
    expect(seen).toHaveLength(1)
  })

  test("a network failure rejects with fetch's error", async () => {
    const closed = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response(null) })
    const endpoint = new URL("/push", closed.url).href
    await closed.stop(true)
    await expect(sendPush({ ...SUBSCRIPTION, endpoint }, "x", { ...LOCAL, vapid })).rejects.toBeDefined()
  })

  test("each input error is thrown before any request, and none names the private key or the auth secret", async () => {
    seen.length = 0
    const good = subscription(201)
    const cases: Array<[Parameters<typeof sendPush>, string, string]> = [
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, subject: "me@example.com" } }],
        `sendPush: vapid.subject must be a mailto: or https: URL (got "me@example.com")`,
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, subject: "http://example.com" } }],
        `sendPush: vapid.subject must be a mailto: or https: URL (got "http://example.com")`,
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, publicKey: vapid.publicKey.slice(1) } }],
        "sendPush: vapid.publicKey must be a base64url P-256 public key",
        "HAMUR_E6208",
      ],
      [
        [
          good,
          "x",
          { ...LOCAL, vapid: { ...vapid, publicKey: toBase64Url(Uint8Array.of(4, ...new Uint8Array(64).fill(1))) } },
        ],
        "sendPush: vapid.publicKey must be a base64url P-256 public key",
        "HAMUR_E6208",
      ],
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, privateKey: `${vapid.privateKey}AA` } }],
        "sendPush: vapid.privateKey must be a base64url P-256 private key",
        "HAMUR_E6208",
      ],
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, privateKey: toBase64Url(new Uint8Array(32)) } }],
        "sendPush: vapid.privateKey must be a base64url P-256 private key",
        "HAMUR_E6208",
      ],
      [
        [good, "x", { ...LOCAL, vapid: { ...vapid, privateKey: "a+b/" } }],
        "sendPush: vapid.privateKey must be a base64url P-256 private key",
        "HAMUR_E6208",
      ],
      [
        [{ ...good, endpoint: "/push" }, "x", { ...LOCAL, vapid }],
        "sendPush: subscription.endpoint must be an http: or https: URL",
        "HAMUR_E6208",
      ],
      [
        [{ ...good, keys: { ...good.keys, p256dh: vapid.privateKey } }, "x", { ...LOCAL, vapid }],
        "sendPush: subscription.keys.p256dh must be a base64url P-256 public key",
        "HAMUR_E6208",
      ],
      [
        [{ ...good, keys: { ...good.keys, auth: `${RFC.auth}AA` } }, "x", { ...LOCAL, vapid }],
        "sendPush: subscription.keys.auth must be 16 bytes in base64url",
        "HAMUR_E6208",
      ],
      [
        [good, "x", { ...LOCAL, vapid, ttl: -1 }],
        "sendPush: ttl must be an integer from 0 to 2419200 (got -1)",
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, ttl: 1.5 }],
        "sendPush: ttl must be an integer from 0 to 2419200 (got 1.5)",
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, ttl: 2419201 }],
        "sendPush: ttl must be an integer from 0 to 2419200 (got 2419201)",
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, urgency: "urgent" as "high" }],
        `sendPush: urgency must be "very-low", "low", "normal" or "high" (got "urgent")`,
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, timeout: 0 }],
        "sendPush: timeout must be a positive integer of milliseconds (got 0)",
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, topic: "a b" }],
        `sendPush: topic must be at most 32 characters of A–Z, a–z, 0–9, - and _ (got "a b")`,
        "HAMUR_E6212",
      ],
      [
        [good, "x", { ...LOCAL, vapid, topic: "a".repeat(33) }],
        `sendPush: topic must be at most 32 characters of A–Z, a–z, 0–9, - and _ (got "${"a".repeat(33)}")`,
        "HAMUR_E6212",
      ],
    ]
    for (const [args, message, code] of cases) {
      const error = await sendPush(...args).then(
        () => undefined,
        (thrown: Error) => thrown,
      )
      expect((error as DiagnosticError | undefined)?.text).toBe(message)
      expect(String((error as DiagnosticError | undefined)?.code)).toBe(code)
      expect(error?.message).toContain(message)
      expect(error?.message).not.toContain(vapid.privateKey)
      expect(error?.message).not.toContain(RFC.auth)
    }
    expect(seen).toHaveLength(0)
  })

  test("a 307 is returned as its status and not followed", async () => {
    seen.length = 0
    expect(await sendPush(subscription(307), "x", { ...LOCAL, vapid })).toEqual({ status: 307, gone: false })
    expect(seen.map((entry) => entry.path)).toEqual(["/push/307"])
  })

  test("an endpoint that does not answer within timeout rejects with the sendPush message", async () => {
    const hanging = { ...SUBSCRIPTION, endpoint: new URL("/push/hang", server.url).href }
    await expect(sendPush(hanging, "x", { ...LOCAL, vapid, timeout: 50 })).rejects.toThrow(
      "sendPush: the push service did not answer within 50 ms",
    )
    await expect(sendPush(hanging, "x", { ...LOCAL, vapid, timeout: 50 })).rejects.toMatchObject({
      code: "HAMUR_E6210",
    })
  })

  test("without allowInsecureEndpoint only https: endpoints on public hosts are accepted, before any request", async () => {
    seen.length = 0
    const at = (endpoint: string) =>
      sendPush({ ...SUBSCRIPTION, endpoint }, "x", { vapid }).then(
        () => "sent",
        (error: DiagnosticError) => error.text,
      )
    expect(await at(subscription(201).endpoint)).toBe("sendPush: subscription.endpoint must be an https: URL")
    const hosts: Array<[string, string]> = [
      ["https://localhost/push", "localhost"],
      ["https://app.localhost/push", "app.localhost"],
      ["https://127.0.0.1/push", "127.0.0.1"],
      ["https://2130706433/push", "127.0.0.1"],
      ["https://169.254.169.254/latest/meta-data", "169.254.169.254"],
      ["https://10.1.2.3:8443/push", "10.1.2.3"],
      ["https://192.168.0.10/push", "192.168.0.10"],
      ["https://[::1]/push", "[::1]"],
      ["https://[fe80::1]/push", "[fe80::1]"],
      ["https://[fd00::1]/push", "[fd00::1]"],
      ["https://[::ffff:10.0.0.1]/push", "[::ffff:a00:1]"],
    ]
    for (const [endpoint, host] of hosts)
      expect(await at(endpoint)).toBe(
        `sendPush: subscription.endpoint must not be a local or private address (got host "${host}")`,
      )
    expect(seen).toHaveLength(0)
  })

  test("a payload that is not a string, a Uint8Array or null is refused, undefined too", async () => {
    const cases: Array<[unknown, string]> = [
      [{ title: "hi" }, "object"],
      [42, "number"],
      [undefined, "undefined"],
      [["x"], "an array"],
    ]
    for (const [payload, type] of cases) {
      await expect(sendPush(subscription(201), payload as string, { ...LOCAL, vapid })).rejects.toThrow(
        `sendPush: payload must be a string, a Uint8Array or null (got ${type})`,
      )
    }
  })

  test("ttl 0, every urgency and a 32-character topic are accepted", async () => {
    seen.length = 0
    for (const urgency of ["very-low", "low", "normal", "high"] as const)
      await sendPush(subscription(201), "x", { ...LOCAL, vapid, ttl: 0, urgency, topic: "A-z_0".padEnd(32, "9") })
    expect(seen.map((entry) => [entry.headers.ttl, entry.headers.urgency, entry.headers.topic])).toEqual(
      ["very-low", "low", "normal", "high"].map((urgency) => ["0", urgency, "A-z_0".padEnd(32, "9")]),
    )
  })
})
