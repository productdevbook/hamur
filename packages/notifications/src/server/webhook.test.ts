import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { postWebhook, signWebhook } from "./webhook.ts"

// The vectors of the Standard Webhooks libraries (libraries/javascript/src/webhook.test.ts, "sign function works").
const SECRET = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"
const ID = "msg_p5jXN8AQM9LWM0D4loKWxJek"
const TIMESTAMP = 1614265330
const BODY = '{"test": 2432232314}'
const SIGNATURE = "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE="

const target = { url: "https://hooks.example.com/t0ken", secret: SECRET }

const failure = (url: string, send: (url: string, init: RequestInit) => Promise<Response>): Promise<string> =>
  postWebhook({ ...target, url }, ID, BODY, { send }).then(
    () => "",
    (error: Error) => error.message,
  )

test("signWebhook gives the signature Standard Webhooks publishes", async () => {
  expect(await signWebhook(SECRET, ID, TIMESTAMP, BODY)).toBe(SIGNATURE)
})

test("a secret that is not whsec_ and base64 is refused without being named", async () => {
  for (const secret of ["MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw", "whsec_", "whsec_%%%"])
    await expect(signWebhook(secret, ID, TIMESTAMP, BODY)).rejects.toThrow(
      diagnostic(
        { code: "HAMUR_E6815", message: "the webhook secret must be whsec_ followed by the base64 of the key" },
        {},
      ),
    )
})

test("postWebhook sends the body with the Standard Webhooks headers and follows no redirect", async () => {
  const sent: Array<[string, RequestInit]> = []
  const send = async (url: string, init: RequestInit) => (sent.push([url, init]), new Response("ok"))
  await postWebhook(target, ID, BODY, { send, now: () => TIMESTAMP * 1000 + 999 })
  const [url, init] = sent[0]!
  expect(url).toBe(target.url)
  expect([init.method, init.redirect, init.body]).toEqual(["POST", "manual", BODY])
  expect(init.headers).toEqual({
    "content-type": "application/json",
    "webhook-id": ID,
    "webhook-timestamp": String(TIMESTAMP),
    "webhook-signature": SIGNATURE,
  })
})

test("a URL that could reach a private address is refused before any request", async () => {
  let asked = 0
  const send = async () => (asked++, new Response("ok"))
  for (const url of [
    "http://hooks.example.com",
    "https://127.0.0.1",
    "https://2130706433",
    "https://[::1]",
    "https://localhost",
    "https://metadata.google.internal",
    "https://hooks.example.com:8080",
    "https://user:pass@hooks.example.com",
  ])
    expect(await failure(url, send)).toStartWith("HAMUR_E6816 the webhook URL is refused: ")
  expect(asked).toBe(0)
})

test("a redirect and a refusal fail with their status", async () => {
  const answer = (status: number) => async () =>
    new Response("body", { status, headers: { location: "https://127.0.0.1" } })
  expect(await failure(target.url, answer(302))).toBe("302")
  expect(await failure(target.url, answer(502))).toBe("502 Bad Gateway")
})

test("a request without an answer fails without its URL", async () => {
  const reject = (error: Error) => () => Promise.reject(error)
  const refused = Object.assign(new Error(`connect ECONNREFUSED ${target.url}`), { code: "ECONNREFUSED" })
  expect(await failure(target.url, reject(refused))).toBe("the request failed (ECONNREFUSED)")
  expect(await failure(target.url, reject(new DOMException("timed out", "TimeoutError")))).toBe("no answer in 10 s")
  const resolved = new Error("resolves to 10.0.0.1, a private, loopback or link-local address")
  expect(await failure(target.url, reject(resolved))).toBe(resolved.message)
})
