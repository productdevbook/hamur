import { createHmac, randomBytes } from "node:crypto"
import { expect, test } from "bun:test"
import { verifyWebhook } from "../server/receive-webhook.ts"

const key = randomBytes(32)
const secret = `whsec_${key.toString("base64")}`
const now = Date.now()
const body = JSON.stringify({ type: "invoice.overdue", invoiceId: "2026-14", days: 3 })

function signed(at: number, text = body) {
  const timestamp = Math.floor(at / 1000)
  const signature = createHmac("sha256", key).update(`msg_1.${timestamp}.${text}`).digest("base64")
  return new Headers({
    "webhook-id": "msg_1",
    "webhook-timestamp": String(timestamp),
    "webhook-signature": `v1,${signature}`,
  })
}

test("a delivery that was signed with the secret and is recent passes", async () => {
  expect(await verifyWebhook(secret, signed(now), body, now)).toBe(true)
})

test("a changed body, a wrong key and a stale timestamp fail", async () => {
  expect(await verifyWebhook(secret, signed(now), `${body} `, now)).toBe(false)
  const other = `whsec_${randomBytes(32).toString("base64")}`
  expect(await verifyWebhook(other, signed(now), body, now)).toBe(false)
  expect(await verifyWebhook(secret, signed(now - 10 * 60_000), body, now)).toBe(false)
})
